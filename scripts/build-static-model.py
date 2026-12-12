"""Package the Latin WordPiece rows of a trained Sentence Transformers model for the browser."""
import argparse
import json
from pathlib import Path
import re
import struct

import numpy as np

SOURCE = 'sentence-transformers/static-similarity-mrl-multilingual-v1'
REVISION = 'b68f4122911bcffcd6e1f695f2d99cd6788972d8'

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('directory', type=Path, help='Directory containing tokenizer.json and model.safetensors')
parser.add_argument('--dimensions', type=int, default=64)
parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[1] / 'src/engine/staticEmbeddings.bin')
args = parser.parse_args()

tokenizer = json.loads((args.directory / 'tokenizer.json').read_text(encoding='utf8'))
vocab = tokenizer['model']['vocab']
# The shipped console supports Spanish and English. Preserve Latin word pieces,
# numbers and punctuation in the original vocabulary order.
rows = sorted(
    ((token, index) for token, index in vocab.items()
     if re.fullmatch(r'(?:##)?[\x21-\x7e\u00a0-\u024f\u1e00-\u1eff]+', token)
     and not token.startswith('[unused')),
    key=lambda row: row[1],
)

model_file = args.directory / 'model.safetensors'
with model_file.open('rb') as source:
    header_size = struct.unpack('<Q', source.read(8))[0]
    tensors = json.loads(source.read(header_size))
tensor = tensors['embedding.weight']
if tensor['dtype'] != 'F32' or tensor['shape'][0] != len(vocab) or not 1 <= args.dimensions <= tensor['shape'][1]:
    raise ValueError('The supplied files do not match the expected embedding model')
matrix = np.memmap(model_file, dtype='<f4', mode='r', offset=8 + header_size + tensor['data_offsets'][0], shape=tuple(tensor['shape']))
weights = matrix[[index for _, index in rows], :args.dimensions]
scales = np.maximum(np.max(np.abs(weights), axis=1), 1e-12) / 127
quantized = np.rint(weights / scales[:, None]).astype('int8')
wordpieces = '\n'.join(token for token, _ in rows).encode('utf8')
output = args.out
with output.open('wb') as bundle:
    bundle.write(struct.pack('<III', args.dimensions, len(rows), len(wordpieces)))
    bundle.write(wordpieces)
    bundle.write(scales.astype('<f4').tobytes())
    bundle.write(quantized.tobytes())
print(f'{SOURCE}@{REVISION} · {len(rows)} tokens × {args.dimensions} dimensions · {output.stat().st_size:,} bytes')
