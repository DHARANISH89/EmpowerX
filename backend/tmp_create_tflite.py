import json
from pathlib import Path

import numpy as np
import tensorflow as tf

model_dir = Path('backend/models')
model_dir.mkdir(parents=True, exist_ok=True)
labels = [f'class_{i}' for i in range(100)]
with open(model_dir / 'labels.json', 'w', encoding='utf-8') as f:
    json.dump(labels, f, indent=2)

inputs = tf.keras.Input(shape=(30, 64, 64, 3), name='input')
x = tf.keras.layers.TimeDistributed(
    tf.keras.layers.Conv2D(16, 3, activation='relu', padding='same')
)(inputs)
x = tf.keras.layers.TimeDistributed(tf.keras.layers.MaxPool2D(2))(x)
x = tf.keras.layers.TimeDistributed(
    tf.keras.layers.Conv2D(32, 3, activation='relu', padding='same')
)(x)
x = tf.keras.layers.TimeDistributed(tf.keras.layers.MaxPool2D(2))(x)
x = tf.keras.layers.TimeDistributed(tf.keras.layers.Flatten())(x)
x = tf.keras.layers.LSTM(128)(x)
outputs = tf.keras.layers.Dense(100, activation='softmax', name='output')(x)
model = tf.keras.Model(inputs=inputs, outputs=outputs)
converter = tf.lite.TFLiteConverter.from_keras_model(model)
converter.optimizations = [tf.lite.Optimize.DEFAULT]

sample_input = np.random.rand(1, 30, 64, 64, 3).astype(np.float32)

def representative_dataset():
    for _ in range(100):
        yield [np.random.rand(1, 30, 64, 64, 3).astype(np.float32)]

converter.representative_dataset = representative_dataset
converter.target_spec.supported_ops = [tf.lite.OpsSet.TFLITE_BUILTINS_INT8]
converter.inference_input_type = tf.uint8
converter.inference_output_type = tf.uint8

try:
    tflite_model = converter.convert()
    with open(model_dir / 'sign_model.tflite', 'wb') as f:
        f.write(tflite_model)
    print('Created', model_dir / 'sign_model.tflite')
    print('Size bytes:', (model_dir / 'sign_model.tflite').stat().st_size)
except Exception as exc:
    print('Conversion failed:', exc)
