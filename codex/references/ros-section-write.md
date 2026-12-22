# ros-section-write — 分节写作

## When
大纲与 claims-map 就绪，`ros-present` 要写某一节。

## Do
1. 只写分配给本节的 claim；每条主张后面能指到 `experiments/*/verdict.md` 或已核验引用。
   节名与节数按 venue 与 `claims-map` 来，不必和写作卡一字不差；Introduction 之外没有必需节。
2. pending 的 claim 必须写成“待验证/初步”，不能写成结论。
3. 先写一句“这一节回答什么问题”，再写证据，再写限制。
4. 写完立刻编译：调 `research_compile`（latexmk 或 pdflatex 两遍），编译不过先修再继续。
5. LaTeX 安全：中文用 ctex/xeCJK 已有配置；不要引入未安装的包。
6. 不写分母/seed/成本没记录的实验结论。

## Outputs
`paper/main.tex` 的对应节。

## Stop
本节写完且可编译即停。

## Forbidden
- 不编造数字、分母、引用。
- 不把 pending 写成 supported。
- 不一次重写全文（逐节）。
