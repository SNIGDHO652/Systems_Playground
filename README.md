# Systems Playground

Explore 240 interactive simulations across 24 computer systems topics. Experiments run in your browser and use simplified models for learning.

## Try It !

https://systems-playground.snigdhobanerjee2001.workers.dev/#1

## Run locally

From the repository root, run the following command with Python 3 installed.

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory docs
```

Open [Systems Playground](http://127.0.0.1:8080). Press `Ctrl+C` in the terminal to stop the server.

## Run an experiment

1. Browse the sections or press `/` to search. Try **Round robin**.
2. Change **Time quantum** under **Configuration**. The simulation updates automatically. **Reset** restores the defaults.
3. Press `Space` to play or pause. Use the arrow keys to step, drag the timeline, adjust playback speed, or rewind. Select a chart point to inspect its state.
4. Select **Compare**, change the inputs for B, then select **Run comparison** to see both sets of final metrics and their differences.
5. Select **Export** to download the inputs, trace, metrics, and timing data as JSON.

## Topics

| Area | Simulations |
| --- | --- |
| Processors | Digital logic and arithmetic, instruction pipelines, out-of-order and speculative execution, multicore memory ordering |
| Operating systems | CPU scheduling, threads and synchronization, processes and kernel I/O, embedded and real-time systems |
| Memory and storage | Virtual memory, caches and locality, DRAM and interconnects, memory allocation and runtimes, storage and file systems |
| Networks and services | Local networks and routing, transport and queuing, backend performance, containers and cloud infrastructure |
| Data systems | Databases and transactions, distributed systems, messaging and stream processing |
| Execution and acceleration | Compilers and program execution, GPU execution and CUDA, AI training and inference, accelerators and performance modeling |

## Measure performance

- Open **Dashboard** to inspect latency, cache hits, and failures across the last 300 primary runs. Filter by simulator, time, or cache status. Restore a run, export filtered results as JSON, or clear history.
- Use **Benchmark** to repeat fresh or cached trials, compare compute and round-trip times, and download the results as JSON.

## Add a simulator

Select **Add simulator** and import a local [simulator.json](simulator.json) or paste a public GitHub repository URL with that file at its root. The app reads the JSON model without running repository code.

Use **My simulators** to refresh, download, or remove models. History and installed models stay in the current browser profile. Export them before clearing site data.
