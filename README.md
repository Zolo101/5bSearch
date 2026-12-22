# 5bSearch

5bSearch is a program that can beat & optimise BFDIA 5b levels using Go Explore. For more info on the algorithm, check out it's paper, [Go-Explore: a New Approach for Hard-Exploration Problems](https://arxiv.org/abs/1901.10995)

There's a lot of cool stuff this opens up, for example some hypotheticals:

- 5beam: Making sure a level someone uploads is possible
- Predicting the difficulty of a level
- Finding out how long a level is
- A "ghost" you can watch if you need help on a level
- Find new strategies for speedrunning. Potentially even find strategies humans can do

## What is this

5bSearch is actually two programs, **Searcher** and **Optimiser**.

Each searcher and optimiser uses 1 thread, so you can run optimisers on multiple levels!

### Searcher

Simply beat the level no matter what, so the result won't be optimal. Currently it uses the Go Explore algorithm with no policy. (Meaning no reinforcement learning!)

### Optimiser

Take a finished input sequence of a level, and find shortcuts by adding mutations to the input sequence.

## How to run

**NOTE: I'm working on a website for this, it will be out very soon!**

Go to the releases tab to the right and download the Searcher or Optimiser based on your OS.

```bash
./Searcher.exe [level num]
```

You can run the input sequences on the [TAS site](https://whirli.ng/HTML5b/)

## Limitations

The searcher's ability to complete levels is dependant on your RAM. It can and WILL keep using your available memory until you stop the program. ~4GB free memory is recommended.

Currently the searcher is really bad at:

- It cannot beat levels with ANY dialogue (for now)
- Levels with a lot of playable characters
- Levels with a lot of moving entities
- Levels where you need a wait a while
- Levels that require several grab boosts. It can do level 53 but just barely, because it has to find grab boosts by first principles.
- 5beam: Levels that require that weird clipping tile glitch. It can't do that...

## le ai disclaimer

AI was used to make Headless 5b, the Optimiser "Mutations" & WeightedSampler formulae.
