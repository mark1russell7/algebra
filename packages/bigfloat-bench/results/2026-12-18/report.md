A ratio is the time of the baseline over the time of the arm with the verb `bigfloat`. Below 1, the baseline is faster.

| Arm | Baseline | Verdict for the baseline | Median ratio | small | large | well | ill | orient-random | orient-near | incircle-random | incircle-near |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| stage | exact | faster | 0.3051 | faster 0.05704 | faster 0.3155 | cannot decide 2.133 | faster 0.2090 | faster 0.2987 | faster 0.2900 | faster 0.4921 | faster 0.9161 |
| stage | interval | faster | 0.04059 | faster 0.02362 | faster 0.1495 | faster 0.04081 | faster 0.03162 | faster 0.03217 | faster 0.03284 | faster 0.04680 | faster 0.05211 |
| 64 | exact | faster | 0.4666 | faster 0.1106 | faster 0.3144 | slower 2.473 | faster 0.5670 | faster 0.4626 | faster 0.4088 | faster 0.5389 | cannot decide 0.9627 |
| 64 | interval | faster | 0.05256 | faster 0.06162 | faster 0.1461 | faster 0.04944 | faster 0.09082 | faster 0.04744 | faster 0.04785 | faster 0.05256 | faster 0.05866 |
| 128 | exact | faster | 0.4692 | faster 0.1045 | faster 0.2975 | slower 2.530 | faster 0.5799 | faster 0.4594 | faster 0.4283 | faster 0.5545 | same 1.020 |
| 128 | interval | faster | 0.05425 | faster 0.05654 | faster 0.1353 | faster 0.04778 | faster 0.08465 | faster 0.04583 | faster 0.04834 | faster 0.05495 | faster 0.05655 |
| 256 | exact | faster | 0.4655 | faster 0.08962 | faster 0.2507 | slower 2.481 | cannot decide 0.5737 | faster 0.4526 | faster 0.4246 | faster 0.5520 | slower 1.071 |
| 256 | interval | faster | 0.05508 | faster 0.05035 | faster 0.1178 | faster 0.04757 | faster 0.08997 | faster 0.04433 | faster 0.04644 | faster 0.05474 | faster 0.06011 |
| 512 | exact | faster | 0.4738 | faster 0.07340 | faster 0.1842 | slower 2.621 | cannot decide 0.5848 | faster 0.4604 | faster 0.4298 | faster 0.5534 | slower 1.105 |
| 512 | interval | faster | 0.05419 | faster 0.04403 | faster 0.08449 | faster 0.04924 | faster 0.08633 | faster 0.04554 | faster 0.04594 | faster 0.05302 | faster 0.06036 |
| 1024 | exact | faster | 0.4752 | faster 0.03349 | faster 0.1034 | slower 2.732 | cannot decide 0.5797 | faster 0.4654 | faster 0.4330 | faster 0.5665 | slower 1.105 |
| 1024 | interval | faster | 0.05709 | faster 0.02786 | faster 0.04962 | faster 0.05436 | faster 0.09578 | faster 0.05394 | faster 0.05720 | faster 0.06178 | faster 0.06646 |
| 2048 | exact | faster | 0.4731 | faster 0.01760 | faster 0.04584 | slower 2.621 | cannot decide 0.5711 | faster 0.4715 | faster 0.4328 | faster 0.5660 | slower 1.109 |
| 2048 | interval | faster | 0.04717 | faster 0.01196 | faster 0.02118 | faster 0.04806 | faster 0.08361 | faster 0.04345 | faster 0.04463 | faster 0.05270 | faster 0.05985 |
| 4096 | exact | faster | 0.4638 | faster 0.01673 | faster 0.01737 | slower 2.629 | faster 0.5811 | faster 0.4617 | faster 0.4270 | faster 0.5488 | slower 1.069 |
| 4096 | interval | faster | 0.05296 | faster 0.01045 | faster 0.008023 | faster 0.05330 | faster 0.09275 | faster 0.04758 | faster 0.05167 | faster 0.05465 | faster 0.06102 |

| Arm | Cost (ns for one node and one point) |
| --- | --- |
| interval | 66.15 |
| exact | 567.4 |
| 256 | 1195 |
| 512 | 1196 |
| 4096 | 1208 |
| 128 | 1209 |
| 2048 | 1242 |
| 1024 | 1279 |
| 64 | 1290 |
| stage | 1652 |

The limit of the stage: 4096 bits.

| Question | Answered | Wrong | Median precision | Largest precision | Median bound |
| --- | --- | --- | --- | --- | --- |
| sign | 4096 of 4096 | 0 | 64.00 | 512.0 | 1.084e-19 |
| abs 1e-9 | 4096 of 4096 | 0 | 64.00 | 128.0 | 2.711e-20 |
| rel 1e-12 | 4096 of 4096 | 0 | 64.00 | 512.0 | 0.000 |
| rel 0 | 3884 of 4096 | 0 | 128.0 | 512.0 | 0.000 |
| rel 1e-30 | 4096 of 4096 | 0 | 128.0 | 512.0 | 0.000 |
