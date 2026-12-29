# How SkyPrompt is measured

These rules were written before any shape existed.

- [`prompts/dev.json`](prompts/dev.json): 20 prompts for development. They may be looked at and tuned on.
- [`prompts/final.json`](prompts/final.json): 100 prompts for the final test, 30 of them odd combinations. They are
  never tuned on and stay out of the shape library and the training data.
- **Recognition:** a vision model that did not design the shapes sees only the drones and picks one of ten prompts, so
  guessing gives 10%. [`choices.py`](choices.py) fixes the nine wrong answers and their order in advance.
- Every prompt counts, including those where no valid shape was made.
