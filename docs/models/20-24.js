const nativeDefs = [
  ["Subscribers:4:1:12|Delivery:Queue/Pub-sub", "Published|Deliveries"],
  [
    "Failure:Before processing/Before ACK/After ACK|Retries:2:0:5",
    "Attempts|Effects|Duplicates",
  ],
  ["Partitions:12:1:40|Consumers:6:1:16", "Consumers|Idle|Max assignments"],
  [
    "Partitions:5:2:16|Hot share %:60:0:100|Service:4:1:16",
    "Peak lag|Total lag",
  ],
  [
    "Batch cap:8:1:24|Timeout:5:1:20|Arrival gap:2:1:8",
    "Dispatched|Batch size|Max wait",
  ],
  ["Dedup window:5:0:12|Repeat gap:4:1:12", "Events|Effects|Duplicates"],
  ["Retry limit:3:0:8|Bad every:4:2:8", "Attempts|Quarantined|Healthy"],
  ["Window width:6:1:16|Slide:3:1:12", "Open windows|Memberships"],
  [
    "Allowed lateness:3:0:12|Delay every third:6:0:16",
    "Event time|Watermark|Dropped",
  ],
  ["Checkpoint interval:6:1:16|Failure tick:23:1:64", "Processed|Saved|Replay"],
  [
    "Layers:8:2:16|Change from layer:4:1:16|Layer MiB:16:1:100",
    "Reused MiB|Rebuilt MiB",
  ],
  [
    "Processes:8:1:24|PID namespace:Isolated/Shared|Mounts:Isolated/Shared",
    "Visible PIDs|Mount groups",
  ],
  ["Quota:4:1:12|Period:8:1:20", "Run ticks|Throttled|CPU %"],
  [
    "Limit MiB:128:16:512|Growth:12:1:64|Reclaimable MiB:32:0:100",
    "Resident MiB|Reclaimed|Failures",
  ],
  [
    "Nodes:4:2:8|Policy:Spread/Pack|Pod CPU:3:1:8|Pod GiB:4:1:16",
    "Placed|Pending|Active nodes",
  ],
  [
    "Target %:65:10:100|Startup ticks:3:1:10|Stabilize ticks:4:0:10",
    "Demand|Ready|Pending",
  ],
  [
    "Replicas:8:2:20|Surge:2:1:5|Readiness ticks:3:1:8",
    "Old|New ready|Pending",
  ],
  [
    "Startup:8:1:20|Probe interval:2:1:8|Failure limit:5:1:12",
    "Ready|Restarts|Failures",
  ],
  [
    "Displaced pods:10:1:32|Spare slots:6:0:32|Detection:3:1:10",
    "Pending|Restored",
  ],
  [
    "Startup ticks:6:1:16|Burst duration:15:1:32|Pods per node:5:1:16",
    "Demand|Nodes|Pending pods",
  ],
  [
    "Billions of parameters:12:1:80|Bytes per weight:2:1:4|Optimizer bytes:8:0:16",
    "Weights GB|Optimizer GB|Total GB",
  ],
  null,
  [
    "Sequence × 128:12:1:64|Heads:16:1:64|Tile:64:8:256",
    "Full scores MiB|One tile per head MiB",
  ],
  [
    "Context × 128:24:1:128|KV heads:8:1:64|Layers:32:1:96|Batch:4:1:32",
    "Tokens|KV MiB",
  ],
  [
    "Block tokens:16:1:64|Sequence count:12:1:40",
    "Used tokens|Allocated|Waste",
  ],
  [
    "Slots:4:1:8|Batching:Continuous/Fixed|Requests:16:2:48",
    "Active|Tokens|Completed",
  ],
  [
    "Prompt tokens:128:8:1024|Chunk size:32:1:256|Active decodes:8:1:32",
    "Prefilled|Decoded|Step cost",
  ],
  [
    "Devices:8:2:32|Tensor MiB:128:1:1024|GB per second:50:1:400",
    "Rounds|MiB per device|Time ms",
  ],
  ["Stages:4:2:16|Microbatches:8:1:64", "Busy stages|Idle %|Finished"],
  [
    "Devices:8:1:32|Weights GiB:32:1:256|Activation GiB:4:1:64|Layout:Data/Tensor/Pipeline",
    "Per device GiB|Transfer GiB",
  ],
  [
    "Reload:16:1:100|Clock MHz:8:1:100|Prescaler:16:1:256",
    "Counter|Elapsed µs|Interrupts",
  ],
  ["Duty %:40:0:100|Period:20:2:64", "Output|Counter|Average %"],
  ["Byte:85:0:255|Clock error %:4:-20:20", "TX bit|RX bit|Errors"],
  ["Byte:157:0:255|Phase:Matched/Opposite", "Sent|Received|Shift register"],
  ["Controller A:68:0:127|Controller B:72:0:127", "A bit|B bit|Bus"],
  [
    "Handler ticks:6:1:16|High arrival:3:1:12|Nesting:On/Off",
    "Low left|High left|High wait",
  ],
  [
    "Policy:EDF/Rate monotonic|Period A:4:2:12|Period B:7:3:16|Work per release:2:1:6",
    "Running task|Misses|Backlog",
  ],
  ["Timeout:6:1:16|Block starts:9:1:18|Block ticks:8:1:24", "Timer|Resets"],
  [
    "Signal Hz:7:1:90|Sample Hz:40:4:120|Bits:5:1:12",
    "Input|Quantized|Error × 1000",
  ],
  [
    "Acquisition ticks:4:1:12|Processing ticks:6:1:16|Buffers:2:1:2",
    "Completed|Dropped|Queued",
  ],
  ["Workers:32:1:128|Serial %:10:0:100", "Speedup|Efficiency %"],
  [
    "Arithmetic intensity:32:1:128|Peak TFLOPS:12:1:200|Bandwidth GB/s:600:1:4000",
    "Attainable TFLOPS|Compute ceiling",
  ],
  ["Array side:6:2:16|Inner dimension:8:1:32", "Active PEs|MACs|Utilization %"],
  [
    "Tile side:12:1:32|Channels:8:1:64|Dataflow:Weight stationary/Output stationary/Input stationary",
    "Reads|Writes|MACs",
  ],
  [
    "Tile side:24:1:64|Scratch KiB:8:1:128|Matrix side:128:64:512",
    "Required bytes|Fits|Read KiB",
  ],
  [
    "Image side:24:4:128|Kernel:3:1:4|Channels:8:1:32",
    "Image bytes|Expanded bytes",
  ],
  [
    "Fraction bits:8:1:12|Total bits:10:3:16|Value × 100:314:-999:999",
    "Quantized|Error × 1000|Saturated",
  ],
  ["Units:12:1:32|Zeros %:70:0:100", "Nonzeros|Max work|Idle slots"],
  [
    "Tiles:12:1:40|Copy ticks:5:1:30|Compute ticks:7:1:30",
    "Serial ticks|Overlap ticks|Saved ticks",
  ],
  [
    "Clock × 100 MHz:24:1:50|Voltage mV:850:400:1500|Duty %:70:1:100",
    "Power W|Time ms|Energy mJ",
  ],
];
nativeDefs.forEach((d, j) => {
  if (d)
    lab(
      191 + j,
      d[0],
      d[1],
      null,
      "Discrete teaching model. Integer inputs use the units shown. " +
        (d[2] || ""),
    );
});
