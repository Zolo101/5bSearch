# 5bSearch

5bSearch is a program that can beat & optimise BFDIA 5b levels using Go Explore. For more info on the algorithm, check out it's paper, [Go-Explore: a New Approach for Hard-Exploration Problems](https://arxiv.org/abs/1901.10995)

[<img src="searcher.png" width="125" alt="An Inspector Books"/>](searcher.png)

There's a lot of cool stuff this opens up, for example some hypotheticals:

- 5beam: Making sure a level someone uploads is possible
- 5beam: Predicting the difficulty of a level
- Finding out how long a level is
- A "ghost" you can watch if you need help on a level
- Find new strategies for speedrunning. Potentially even find strategies humans can do

![What levels it can beat under 1 minute of searching (green means beat)](levels.svg)

Above are the levels it can beat under 1 minute of searching. (Dialogues aren't supported yet so it cannot complete level 1)

## What is this

NOTE: This README is imcomplete, I'll explain fully how this works later

5bSearch is actually two programs, the **Searcher** and **Optimiser**.

### Searcher

Simply beat the level no matter what, so the result won't be optimal. Currently it uses the Go Explore algorithm with no policy. (Meaning no reinforcement learning!)

### Optimiser

Take a finished input sequence of a level, and find shortcuts by adding mutations to the input sequence.

You can run the input sequences on the [TAS site](https://whirli.ng/HTML5b/).

## How do I use it

NOTE: Advanced options + a website is coming soon

Go to the [Releases section](https://github.com/Zolo101/5bSearch/releases) and download 5bSearch or 5bOptimiser.

Put either of these exectuables in a folder. By default the searcher will use the default BFDIA 5b levels, but if you want it to run custom levels, put your levels.txt in the folder.

```bash
./5bSearch.exe 2 # search level 2
./5bOptimise.exe 2 # optimise level 2
```

After successfully finding a input sequence for a level, it will create a "results" folder with the text file containing them. The optimiser will then use that file and try to find shorter sequences. When it finds one it will overwrite the file!

## Limitations

The searcher's ability to complete levels is dependent on your RAM. It can and WILL keep using your available memory until you stop the program. ~8GB free memory is recommended.

Each searcher and optimiser uses 1 thread, so you can run optimisers on multiple levels!

Currently the searcher is really bad at:

- It cannot beat levels with ANY dialogue (for now)
- Levels with a lot of playable characters
- Levels with a lot of moving entities
- Levels where you need a wait a while
- Levels that require several grab boosts. It can do level 53 but just barely, because it has to find grab boosts by first principles.
- 5beam: Levels that require that weird clipping tile glitch. It can't do that...

## le ai disclaimer

AI was used to make Headless 5b, the Optimiser "Mutations" & WeightedSampler formulae.
