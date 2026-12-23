A ratio is the time of the stitched plan over the time of the fixed stage. Below 1, the stitched plan is faster.

| Fixed stage | Verdict | Median ratio | small | large | well | ill | orient-random | orient-near | incircle-random | incircle-near |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| float | slower | 2.623 | same 1.004 | slower 4.750 | same 1.003 | slower 114.7 | same 1.001 | slower 17.13 | same 1.002 | slower 217.8 |
| ball | cannot decide | 2.191 | cannot decide 0.9618 | slower 3.200 | faster 0.2420 | slower 28.01 | faster 0.4941 | slower 7.110 | faster 0.2210 | slower 45.38 |
| interval | cannot decide | 1.673 | faster 0.7101 | slower 2.527 | faster 0.08684 | slower 8.916 | faster 0.1806 | slower 3.225 | faster 0.07126 | slower 14.57 |
| exact | faster | 0.2675 | cannot decide 0.07683 | cannot decide 1.011 | faster 0.002043 | slower 1.206 | faster 0.01444 | faster 0.3216 | faster 0.006418 | faster 0.7022 |

The stitched answers that fail: **0**.

| Stage | Cost (ns for one node and one point) |
| --- | --- |
| float | 9.612 |
| ball | 22.77 |
| interval | 59.80 |
| exact | 651.3 |

| Question | Arm | Answered | Wrong | Median bound |
| --- | --- | --- | --- | --- |
| sign | float | 2332 of 4096 | 0 | 7.203e-15 |
| sign | ball | 2549 of 4096 | 0 | 2.038e-15 |
| sign | interval | 2926 of 4096 | 0 | 8.882e-16 |
| sign | exact | 3993 of 4096 | 0 | 1.489e-33 |
| sign | stitched | 4096 of 4096 | 0 | 2.578e-16 |
| abs 1e-9 | float | 2496 of 4096 | 0 | 1.205e-15 |
| abs 1e-9 | ball | 2556 of 4096 | 0 | 3.157e-16 |
| abs 1e-9 | interval | 3057 of 4096 | 0 | 3.886e-16 |
| abs 1e-9 | exact | 3993 of 4096 | 0 | 1.489e-33 |
| abs 1e-9 | stitched | 4096 of 4096 | 0 | 9.404e-16 |
| rel 1e-12 | float | 2088 of 4096 | 0 | 4.785e-15 |
| rel 1e-12 | ball | 2109 of 4096 | 0 | 9.453e-16 |
| rel 1e-12 | interval | 2656 of 4096 | 0 | 5.551e-16 |
| rel 1e-12 | exact | 3993 of 4096 | 0 | 1.489e-33 |
| rel 1e-12 | stitched | 4096 of 4096 | 0 | 3.818e-21 |
| rel 0 | float | 192 of 4096 | 0 | 0.000 |
| rel 0 | ball | 337 of 4096 | 0 | 0.000 |
| rel 0 | interval | 884 of 4096 | 0 | 0.000 |
| rel 0 | exact | 3993 of 4096 | 0 | 1.489e-33 |
| rel 0 | stitched | 4012 of 4096 | 0 | 1.102e-33 |

| Question | Selected plan | Expected cost (ns) |
| --- | --- | --- |
| sign | float, interval, exact | 221.4 |
| abs 1e-9 | float, interval, exact | 198.2 |
| rel 1e-12 | float, interval, exact | 267.9 |
| rel 0 | interval, exact | 570.6 |
