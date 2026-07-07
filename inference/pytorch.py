"""
PyTorch model definitions used by the EmpowerX inference pipeline.
"""

from __future__ import annotations

import torch
import torch.nn as nn


class PositionalEncoding(nn.Module):
    def __init__(self, seq_len: int, units: int):
        super().__init__()
        self.positional_embedding = nn.Parameter(torch.zeros(1, seq_len, units))
        nn.init.trunc_normal_(self.positional_embedding, std=0.02)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return x + self.positional_embedding[:, : x.size(1), :]


class AttentionPooling(nn.Module):
    def __init__(self, units: int):
        super().__init__()
        self.attention_scores = nn.Linear(units, 1)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        weights = torch.softmax(self.attention_scores(x), dim=1)
        return torch.sum(x * weights, dim=1)


class SignTransformer(nn.Module):
    """Transformer-based sign recognizer matching the bundled checkpoint."""

    def __init__(
        self,
        feature_dim: int = 126,
        seq_len: int = 30,
        units: int = 256,
        num_classes: int = 25,
        num_layers: int = 4,
        num_heads: int = 8,
    ):
        super().__init__()
        self.feature_dim = feature_dim
        self.input_projection = nn.Linear(feature_dim, units)
        self.positional_encoding = PositionalEncoding(seq_len, units)

        encoder_layer = nn.TransformerEncoderLayer(
            d_model=units,
            nhead=num_heads,
            dim_feedforward=units * 2,
            dropout=0.1,
            activation="relu",
            batch_first=True,
        )
        self.transformer_encoder = nn.TransformerEncoder(
            encoder_layer,
            num_layers=num_layers,
        )
        self.attention_pooling = AttentionPooling(units)
        self.classification_head = nn.Sequential(
            nn.LayerNorm(units),
            nn.Linear(units, units // 2),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(units // 2, num_classes),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        if x.size(-1) < self.feature_dim:
            pad_width = self.feature_dim - x.size(-1)
            x = torch.nn.functional.pad(x, (0, pad_width))
        elif x.size(-1) > self.feature_dim:
            x = x[..., : self.feature_dim]

        x = self.input_projection(x)
        x = self.positional_encoding(x)
        x = self.transformer_encoder(x)
        x = self.attention_pooling(x)
        logits = self.classification_head(x)
        return torch.softmax(logits, dim=-1)
