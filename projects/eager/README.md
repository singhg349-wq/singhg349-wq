# EAGER · learning from repeated failures

I built a browser demonstration for a paper study at MacEwan University. I wanted to show where a record of an earlier mistake could change a team’s next decision.

![Five scripted teammates in sprint two. The reviewer sees both browser checks pass and the failure-memory box holds one card.](sprint-two.png)

In the first run, the product owner asks the team to reject empty passwords. The scrum master assigns the work, the developer implements the rule, the tester tries an ordinary word, and the reviewer accepts the change. Across three scripted sprints the team keeps missing the same input.

In the second run, the team records the first failure on a card. During sprint two, the card prompts the tester to check both an empty string and the word `maple`. The browser executes those checks. I scripted the dialogue, the card retrieval and the displayed 0.91 similarity score. To rerun the two final checks, download the [single-file browser excerpt](checks.html) and open it locally.

## What the researchers measured

EAGER compares representations of reasoning steps with previously recorded failures. Across three open-source multi-agent systems, the authors reported anomaly-detection F1 scores of **73.57% to 86.18%** and mean detection times of **4.57 to 5.23 seconds**. F1 combines precision and recall. Those measurements come from the authors’ experiments. My demonstration illustrates the decision to revisit one earlier failure. [Table 3 in the paper](https://arxiv.org/html/2603.21522v1#S4)

*Efficient Failure Management for Multi-Agent Systems with Reasoning Trace Representation*, by Lingzhe Zhang, Tong Jia, Mingyu Wang, Weijie Hong, Chiming Duan, Minghua He, Rongqian Wang, Xi Peng, Meiling Wang, Gong Zhang, Renhai Chen and Ying Li (2026). [Authors’ preprint](https://arxiv.org/abs/2603.21522)

[Back to the portfolio](../../README.md)
