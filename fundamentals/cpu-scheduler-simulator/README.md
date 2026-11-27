# CPU scheduler simulator

Compare first-come, first-served with round robin on the same workload. The simulator prints each CPU tick, turnaround and response times, and context switches.

From this directory on a Unix-like system with GCC and Make:

```sh
make CC=gcc
./sched --policy=FCFS --in="Workload Samples/workload1.txt"
./sched --policy=RR --quantum=2 --in="Workload Samples/workload1.txt"
```

The expected round-robin summary is `ctx_switches=5, avgTAT=7.333, avgRESP=0.667`. With Valgrind installed, run `make CC=gcc valgrind` to check both policies for memory leaks.

[Original source revision](https://github.com/singhg349-wq/cpu-scheduler-simulator/tree/f26ace95b8f2247b11016a76663a5abb6244d9cd) · [MIT license](LICENSE) · [Fundamentals collection](../README.md)
