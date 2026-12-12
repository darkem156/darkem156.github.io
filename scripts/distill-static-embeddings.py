"""Distill offline sentence vectors into candidate tables with the deployed binary format."""
import argparse
import json
import re
import struct
import unicodedata
from collections import Counter
from pathlib import Path

import numpy as np

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('vectors', type=Path)
parser.add_argument('weights', type=Path)
parser.add_argument('out_dir', type=Path)
args = parser.parse_args()

samples = json.loads(args.vectors.read_text())
raw = args.weights.read_bytes()
output = args.out_dir
output.mkdir(parents=True, exist_ok=True)
dims, rows, nbytes = struct.unpack_from('<III', raw)
offset = 12 + nbytes
tokens = raw[12:offset].decode().split('\n')
vocabulary = {token: index for index, token in enumerate(tokens)}
scale = np.frombuffer(raw, dtype='<f4', count=rows, offset=offset)
quantized = np.frombuffer(raw, dtype='i1', count=rows*dims, offset=offset+rows*4).reshape(rows, dims)
weights = quantized.astype('f4') * scale[:, None]

def pieces(word):
    start = 0
    ret = []
    while start < len(word):
        end = len(word)
        prefix = '##' if start else ''
        while end > start and prefix + word[start:end] not in vocabulary:
            end -= 1
        if end == start:
            return []
        ret.append(vocabulary[prefix + word[start:end]])
        start = end
    return ret

def vector_rows(text):
    text = ''.join(ch for ch in unicodedata.normalize('NFD', text.lower()) if not unicodedata.category(ch).startswith('M'))
    words = re.findall(r'[^\W_]+|[^\w\s]|_', text, flags=re.UNICODE)
    return Counter(token for word in words if len(word) <= 50 for token in pieces(word))

bags = [vector_rows(sample['text']) for sample in samples]
columns = sorted(set().union(*bags))
positions = dict(zip(columns, range(len(columns))))
design = np.zeros((len(samples), len(columns)), dtype='f4')
for row, bag in enumerate(bags):
    if bag:
        length = sum(bag.values()) ** .5
        for token, count in bag.items():
            design[row, positions[token]] = count / length

base = design @ weights[columns]
norms = np.maximum(np.linalg.norm(base, axis=1, keepdims=True), 1e-8)
original = base / norms
teacher = np.asarray([sample['vector'] for sample in samples], dtype='f4')
teacher -= teacher.mean(axis=0)
_, _, components = np.linalg.svd(teacher, full_matrices=False)
teacher = teacher @ components[:dims].T
teacher /= np.maximum(np.linalg.norm(teacher, axis=1, keepdims=True), 1e-8)
u, _, vt = np.linalg.svd(teacher.T @ original)
aligned = teacher @ (u @ vt)
targets = (aligned - original) * norms
gram = design @ design.T
for strength in [.4, 1.8]:
    regularized = gram.copy()
    regularized.flat[::len(samples)+1] += strength
    delta = design.T @ np.linalg.solve(regularized, targets)
    for mix in [.25, .5, .75]:
        adjusted = weights.copy()
        adjusted[columns] += mix * delta
        scales = np.maximum(np.max(np.abs(adjusted), axis=1), 1e-12) / 127
        matrix = np.rint(adjusted / scales[:, None]).astype('i1')
        (output / f'distilled-{strength}-{mix}.bin').write_bytes(raw[:offset] + scales.astype('<f4').tobytes() + matrix.tobytes())
