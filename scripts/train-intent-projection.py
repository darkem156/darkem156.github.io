"""Fit a shared similarity projection from same-action and different-action query pairs."""
import argparse
import json
import re
import unicodedata
from pathlib import Path

import numpy as np

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("vectors", type=Path)
parser.add_argument("output", type=Path)
parser.add_argument("--steps", type=int, default=800)
parser.add_argument("--mix", type=float, default=.35)
parser.add_argument("--contrasts-dir", type=Path)
parser.add_argument("--contrast-weight", type=float, default=2.)
args = parser.parse_args()
if args.steps < 1 or not 0 <= args.mix <= 1 or args.contrast_weight < 1:
    parser.error("steps must be positive, mix between 0 and 1, and contrast weight at least 1")

samples = json.loads(args.vectors.read_text())
source = np.asarray([sample["values"] for sample in samples], dtype=np.float32)
_, actions = np.unique([sample["label"] for sample in samples], return_inverse=True)
groups = [np.flatnonzero(actions == action) for action in np.unique(actions)]
groups = [group for group in groups if len(group) >= 2]
if len(groups) < 2:
    parser.error("provide at least two actions with at least two examples per action")
identity = np.eye(source.shape[1], dtype=np.float32)
projection = identity.copy()
first_moment = np.zeros_like(identity)
second_moment = np.zeros_like(identity)
rng = np.random.default_rng(514)
temperature = .09

def normalize_text(text):
    folded = "".join(c for c in unicodedata.normalize("NFKD", text.lower())
                     if not unicodedata.category(c).startswith("M"))
    return re.sub(r"[^\w]+|_+", " ", folded).strip()

contrasts = []
if args.contrasts_dir:
    if not all("text" in sample for sample in samples):
        parser.error("export vectors with their text to match contrast pairs")
    by_text = {normalize_text(sample["text"]): i for i, sample in enumerate(samples)}
    for file in sorted(args.contrasts_dir.glob("*.json")):
        rows = json.loads(file.read_text())["rows"]
        if len(rows) % 2:
            parser.error(f"{file} has an incomplete contrast")
        for a, b in zip(rows[0::2], rows[1::2]):
            i, j = (by_text.get(normalize_text(row["query"])) for row in (a, b))
            if i is not None and j is not None and actions[i] != actions[j]:
                contrasts.append((i, j))
    if not contrasts:
        parser.error("no contrast pairs matched training vectors")
    print(f"Training with {len(contrasts)} challenge pairs")
indices_by_action = {actions[group[0]]: group for group in groups}


for step in range(1, args.steps + 1):
    selected = rng.choice(len(groups), min(32, len(groups)), replace=False)
    batch = np.concatenate([rng.choice(groups[i], min(5, len(groups[i])), replace=False) for i in selected])
    chosen_contrasts = []
    if contrasts:
        chosen_contrasts = [contrasts[i] for i in rng.choice(len(contrasts), min(16, len(contrasts)), replace=False)]
        anchors = [i for pair in chosen_contrasts for i in pair]
        # Keep a distinct same-action demonstration available for each anchor.
        positives = [rng.choice(indices_by_action[actions[i]][indices_by_action[actions[i]] != i])
                     for i in anchors if actions[i] in indices_by_action]
        batch = np.unique(np.concatenate((batch, np.asarray(anchors + positives))))
    vectors = source[batch]
    target = actions[batch]
    projected = vectors @ projection
    norms = np.maximum(np.linalg.norm(projected, axis=-1, keepdims=True), 1e-9)
    normalized = projected / norms
    logits = normalized @ normalized.T / temperature
    self_pairs = np.eye(len(batch), dtype=bool)
    logits[self_pairs] = -100
    if chosen_contrasts:
        positions = {index: position for position, index in enumerate(batch)}
        for i, j in chosen_contrasts:
            a, b = positions[i], positions[j]
            logits[a, b] += np.log(args.contrast_weight)
            logits[b, a] += np.log(args.contrast_weight)

    # Pull paraphrases together and push away queries that require a different action.
    positives = (target[:, None] == target[None, :]) & ~self_pairs
    positives_per_row = positives.sum(axis=-1, keepdims=True)
    desired = positives / np.maximum(1, positives_per_row)
    predicted = np.exp(logits - logits.max(axis=-1, keepdims=True))
    predicted /= predicted.sum(axis=-1, keepdims=True)
    error = ((predicted - desired) * (positives_per_row > 0)).astype(np.float32)
    gradient = (error + error.T) @ normalized / (temperature * len(batch))
    gradient -= (gradient * normalized).sum(axis=-1, keepdims=True) * normalized
    gradient = vectors.T @ (gradient / norms) + .0015 * (projection - identity)

    first_moment = .9 * first_moment + .1 * gradient
    second_moment = .999 * second_moment + .001 * np.square(gradient)
    corrected_first = first_moment / (1 - .9 ** step)
    corrected_second = second_moment / (1 - .999 ** step)
    projection -= .002 * corrected_first / (np.sqrt(corrected_second) + 1e-8)

matrix = (1 - args.mix) * identity + args.mix * projection
args.output.write_text(json.dumps(matrix.tolist(), separators=(",", ":")) + "\n")
