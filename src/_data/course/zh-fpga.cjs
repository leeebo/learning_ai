const { fpgaVerifiedOn } = require("../courseMeta.cjs");
const code = require("./fpga-lab.cjs");

module.exports = {
  id: "fpga",
  title: "FPGA：从神经网络到 LLM",
  verifiedOn: fpgaVerifiedOn,
  sections: [
    {
      title: "传统神经网络：已有落地的是推理，不是通用训练",
      paragraphs: [
        "现场可编程门阵列（FPGA）配置的是电路，而不只是换一套指令来执行。查找表（LUT）实现逻辑，触发器保存寄存状态，片上块 RAM（BRAM）存放数据块或 FIFO，DSP 块负责乘加（MAC）等运算。形状固定的量化 CNN 可以让像素依次流过行缓冲、卷积、激活和池化，在片上复用数据，避免每个阶段都把整帧中间结果写出去。只有缓冲区能持续供数、布线后仍满足时序，多开的并行通道才有价值。",
        "这不只是实验室设想：微软在 2018 年报告，Project Brainwave 用 FPGA 实现的软处理器和数据中心互连，为 Bing 智能搜索执行低批量的预训练深度神经网络推理。FINN 提供的是另一类证据：它的官方工具链和硬件示例展示了如何为特定量化网络生成流式数据通路。这两个案例都不能说明 FPGA 更适合做大模型训练，也不能说明每种模型都好映射。",
      ],
    },
    {
      title: "LLM 推理：研究已经演示了什么",
      paragraphs: [
        "Prefill 可以一起处理提示里的多个位置，适合做分块矩阵乘法并复用权重。批量为 1 的 Decode 通常以矩阵–向量运算为主，反复读取权重并访问不断增长的 KV Cache；后续 token 仍依赖上一次生成结果。定制低比特乘加、算子融合和片上缓冲能节约带宽，但激活向量放得进片上，不代表权重和 KV Cache 也放得进。估算一下：70 亿个 4 bit 权重约占 3.5 GB，还没算元数据。假如每个 token 都要从外部内存读完这些权重，要做到每秒 10 个 token，光权重就需要约 35 GB/s。实际 DDR 或 HBM 带宽、可用容量、不支持的算子以及主机传输，都可能主导最终性能。",
        "FlightLLM（2024）把 LLaMA2-7B 映射到带 HBM 的 Alveo U280，并把 Decode 的中间激活留在片上。Hummingbird（2025）报告在 KV260、ZCU104 等嵌入式 FPGA 板上运行 LLaMA3-8B，并借助卸载绕过内存限制。这些是真实硬件上的研究演示，受模型、精度、内存和工作负载限制；它们不能证明 FPGA 可普遍替代 GPU 或专用 ASIC 来服务 LLM，也不能说明接在 SPI 上的小板可以运行这些模型。沿用 Day 15 的首 token 延迟（TTFT）、token 间隔（ITL）、吞吐与能耗指标，测量包括主机工作和回退在内的完整请求。",
      ],
    },
    {
      title: "展望：可重构硬件什么时候值得用",
      paragraphs: [
        "最靠谱的切入点是一个已定位的瓶颈。传感器旁的 FPGA 可以用有界延迟做流式裁剪、缩放或特征提取，减少发往主机的数据，而不在板上运行模型。低批量且长期稳定的模型，若精度和有效内存带宽都达标，可考虑定制低比特或结构化稀疏通路。在服务器上，若瓶颈确实是链路，可编程网卡逻辑可能帮助移动或打包 KV 数据，但必须维护顺序、隔离和背压。这些是候选方向，不是对普及率的预测，也不保证有收益。",
        "小任务先测优化后的 CPU 或 MCU 基线；模型需要频繁变化，或计算图已被现有后端很好覆盖时，先试 runtime 支持的 GPU 或 NPU。只有量实了 I/O、延迟或精度需求仍未满足，并且工作负载足够稳定，才考虑用 FPGA，承担 RTL、布局布线、验证、bitstream 更新和板卡成本。若出货量高、工作负载稳定且开发投入可收回，固定功能 ASIC 可能更合适。比较时对齐模型质量和服务目标，看尾延迟、整机功耗和维护成本，而不是峰值 MAC 数。",
      ],
    },
    {
      title: "ESP32 开发者入门：带时钟的自定义外设",
      paragraphs: [
        "可以把 FPGA 想成 ESP32 旁边的自定义外设。有时钟的状态机更像 SPI 控制器，而不是 FreeRTOS 任务；多个状态机可以在同一个时钟沿推进。ready/valid FIFO 像 DMA 环形队列，都靠握手交接所有权；区别是 RTL 里 valid 为高但 ready 为低时，发送方必须保持数据稳定。用时钟周期、流水线延迟（离结果出来多少拍）和启动间隔（能隔多少拍接收一组新输入）来思考，而不是按 C 语句顺序或 ISR 响应时间来推演。",
        "从 Verilog 或 SystemVerilog 仿真开始：先做计数器，再做下面带复位和背压的有符号点积。接着针对手头板卡综合，约束时钟和引脚，检查 LUT、DSP、BRAM 用量和布线后时序，再相信能跑到的频率。如果 SPI 和计算时钟没有受约束的关系，要按两个时钟域处理，用正确的跨域握手或异步 FIFO。让 ESP32 继续掌管传感器、协议校验、超时和回退；LLM 与请求调度留在算力充足的边缘主机。",
      ],
    },
  ],
  exercise: {
    title: "动手练习：一个 INT8 点积能跑赢 SPI 往返吗？",
    steps: [
      "不用买板。运行下方 Python 3 参考代码。它只累加 4 个有符号 INT8 乘积，不做缩放、加偏置、饱和或再量化。验证 0、19、−1274 和最大正和 65536。通用四项累加器至少需要 18 个有符号位，返回时符号扩展到 32 位。",
      "再仿真一个 RTL 模块：每次请求接收四个样本，先用第一组权重。对比复用一个 MAC 和并行实现。连续送入请求、暂停接收输出，并在有请求处理中途复位。检查结果与参考一致，停顿时输出保持稳定；除复位丢弃在途请求外，不漏不重。换成四个 −128 权重再测一次，验证位宽。记录无停顿时首个结果要多少拍、相邻输入能隔多少拍。",
      "以 10 MHz、单数据线估算两次顺序 SPI 事务：8 字节请求（16 位序号、操作码、保留字节、四个 INT8 样本）和 8 字节回复（回显序号、状态、保留字节、有符号 INT32 和），多字节字段用小端。纯线速下限是 12.8 µs，不包括片选间隔、驱动与排队、等待结果和计算时间。仿真拍数既测不到这些开销，也不能证明板子达到某个时钟频率。",
      "可选上板：确认两边 I/O 电平兼容并共地，ESP32 做 SPI 主机，小帧先用轮询，再参考目标芯片的 ESP-IDF 文档用队列或 DMA 试批量传输。等 FPGA 就绪才读，设超时并校验回显序号和状态，必要时回退到 ESP32 本地点积。反复用相同向量测 CPU-only 和完整卸载路径的 p50/p95，将传输和回退计入。如果卸载更慢，试试批量传输，或让 FPGA 直接吃传感器数据流、只回传摘要；两条路都不赚，就保留 CPU 路径。",
    ],
    code,
  },
  references: [
    ["微软研究院：Project Brainwave 的生产应用", "https://www.microsoft.com/en-us/research/publication/serving-dnns-real-time-datacenter-scale-project-brainwave/"],
    ["AMD 研究团队：FINN 量化数据流工具链", "https://xilinx.github.io/finn/"],
    ["FlightLLM 原始论文", "https://arxiv.org/abs/2401.03868"],
    ["Hummingbird 原始预印本", "https://arxiv.org/abs/2507.03308"],
    ["Icarus Verilog：仿真器入门", "https://steveicarus.github.io/iverilog/usage/getting_started.html"],
    ["乐鑫：ESP-IDF SPI 主机与 DMA", "https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/spi_master.html"],
  ],
};
