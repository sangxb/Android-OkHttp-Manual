window.HANDBOOK_SEARCH_INDEX = [
  {
    "module": "第 01 章 · 架构与 EventListener",
    "title": "1.1 OkHttp 4.x 全景架构与 Retrofit / Okio 协作边界",
    "url": "pages/01-architecture-eventlistener.html#sec-1-1",
    "text": "1.1 OkHttp 4.x 全景架构与 Retrofit / Okio 协作边界 OkHttp 4.x 是 Square 使用 纯 Kotlin 重写（同时保持对 Java 调用方 100% 二进制兼容）的现代 HTTP/1.1 与 HTTP/2 客户端内核。在 Android 生产工程中，95% 以上的应用网络栈采用 Retrofit + OkHttp + Okio 三层分层架构。清晰划清三者职责边界，是设计高可用、可观测网络基建的第一步： 架构层级 核心职责 关键组件 不应越界做的事 Retrofit 2.x（业务契约层） 通过动态代理（Proxy.newProxyInstance）将接口注解解析为 RequestFactory，完成序列化（Gson/Moshi/Kotlinx Serialization/Protobuf）与协程/RxJava 适配（CallAdapter）。 ServiceMethod、Converter.Factory、CallAdapter.Factory 不管理 TCP Socket、不处理连接池、不实现 HTTP/2 帧分片与 RFC 7234 缓存协议。 OkHttp 4.12.x（协议传输层） 负责并发调度、洋葱拦截器责任链、DNS/多 IP 路"
  },
  {
    "module": "第 01 章 · 架构与 EventListener",
    "title": "1.2 为什么全 App 必须共享单例 OkHttpClient？",
    "url": "pages/01-architecture-eventlistener.html#sec-1-2",
    "text": "1.2 为什么全 App 必须共享单例 OkHttpClient？ OkHttp 官方文档将 “OkHttpClients Should Be Shared” 放在最醒目的位置，但在真实线上事故复盘中，“每次请求、每个 ViewModel 或每个三方 SDK 各自 OkHttpClient()” 依然是导致 FD 耗尽崩溃（Too many open files）、OOM（pthread_create failed） 以及 弱网延迟飙升 的头号元凶。 重复创建 OkHttpClient 的四大灾难后果 连接池彻底失效（TCP + TLS 握手全量重做）：每个 OkHttpClient 内部持有独立的 ConnectionPool（底层委托 RealConnectionPool）。新建实例意味着无法复用已有长连接，每次 HTTPS 请求都额外付出 1 RTT (TCP) + 1~2 RTT (TLS)，在 4G/弱网下首包延迟直接暴涨 300ms~900ms，且 HTTP/2 多路复用退化为“每次新建单流”。 线程池与守护线程爆炸：每个 OkHttpClient 都持有独立的 Dispatcher（内部创建无上限的 ThreadPoolExecutor(0, Integer.MAX_V"
  },
  {
    "module": "第 01 章 · 架构与 EventListener",
    "title": "重复创建 OkHttpClient 的四大灾难后果",
    "url": "pages/01-architecture-eventlistener.html#sec-1-2-cost",
    "text": "连接池彻底失效（TCP + TLS 握手全量重做）：每个 OkHttpClient 内部持有独立的 ConnectionPool（底层委托 RealConnectionPool）。新建实例意味着无法复用已有长连接，每次 HTTPS 请求都额外付出 1 RTT (TCP) + 1~2 RTT (TLS)，在 4G/弱网下首包延迟直接暴涨 300ms~900ms，且 HTTP/2 多路复用退化为“每次新建单流”。 线程池与守护线程爆炸：每个 OkHttpClient 都持有独立的 Dispatcher（内部创建无上限的 ThreadPoolExecutor(0, Integer.MAX_VALUE, 60s)）与 TaskRunner "
  },
  {
    "module": "第 01 章 · 架构与 EventListener",
    "title": "正确派生差异化配置：baseClient.newBuilder() 浅拷贝共享池",
    "url": "pages/01-architecture-eventlistener.html#sec-1-2-newbuilder",
    "text": "当业务确实需要针对“大文件上传/下载（超长读写超时）”、“埋点上报（极短超时）”或“刷新 Token 专用无 Authenticator 实例”定制差异化配置时，绝对不要 OkHttpClient.Builder() 重新构造，而是调用 baseClient.newBuilder()。源码证明它会浅拷贝共享所有重型基础设施： kotlin okhttp3/OkHttpClient.kt (4.12.x 源码节选) 复制 // OkHttpClient.kt — newBuilder() 保留并共享核心重型组件 open fun newBuilder(): Builder = Builder(this) internal constr"
  },
  {
    "module": "第 01 章 · 架构与 EventListener",
    "title": "1.3 Request / ResponseBody 不可变与流式契约",
    "url": "pages/01-architecture-eventlistener.html#sec-1-3",
    "text": "1.3 Request / ResponseBody 不可变与流式契约 理解 OkHttp 对象模型的核心只需牢记两句话：Request 与 Response（状态行与响应头）是不可变值对象，可安全跨线程共享；ResponseBody 是一次性底层 Socket 字节流，必须被完整消费或显式关闭。 ResponseBody 消费铁律与内存安全 use {} 强制关闭：任何直接调用 client.newCall(req).execute() 的代码，必须用 Kotlin response.use { ... } 块（等价 Java try-with-resources）。即便业务只判断了 if (!response.isSuccessful) return 而没读取 Body，不关闭也会让底层 TCP 连接一直挂在 RealConnection.calls 无法归还连接池。 string() / bytes() 只能消费一次且严禁用于大文件：调用 body.string() 会将整个响应体一次性读入 JVM 堆内存并在内部 use 自动关流；第二次调用必抛 IllegalStateException(\"closed\")，对 50MB APK 调用 string() 或 bytes() "
  },
  {
    "module": "第 01 章 · 架构与 EventListener",
    "title": "ResponseBody 消费铁律与内存安全",
    "url": "pages/01-architecture-eventlistener.html#sec-1-3-body-contract",
    "text": "use {} 强制关闭：任何直接调用 client.newCall(req).execute() 的代码，必须用 Kotlin response.use { ... } 块（等价 Java try-with-resources）。即便业务只判断了 if (!response.isSuccessful) return 而没读取 Body，不关闭也会让底层 TCP 连接一直挂在 RealConnection.calls 无法归还连接池。 string() / bytes() 只能消费一次且严禁用于大文件：调用 body.string() 会将整个响应体一次性读入 JVM 堆内存并在内部 use 自动关流；第二次调用必抛 IllegalS"
  },
  {
    "module": "第 01 章 · 架构与 EventListener",
    "title": "同步 execute() vs 异步 enqueue() 与协程结构化取消",
    "url": "pages/01-architecture-eventlistener.html#sec-1-3-sync-async",
    "text": "对比维度 同步调用 call.execute() 异步调用 call.enqueue(callback) 执行线程 在当前调用线程阻塞执行（严禁在 Android 主线程调用，会触发 NetworkOnMainThreadException）。 由 Dispatcher.executorService 后台线程池调度执行，回调 onResponse/onFailure 仍在子线程触发。 并发流控 仅登记进 Dispatcher.runningSyncCalls，绕过 maxRequests=64 与 maxRequestsPerHost=5 排队流控！ 严格受 maxRequests 与 maxRequestsPerHost 双阈值"
  },
  {
    "module": "第 01 章 · 架构与 EventListener",
    "title": "1.4 生产级 EventListener 全链路耗时埋点实战",
    "url": "pages/01-architecture-eventlistener.html#sec-1-4",
    "text": "1.4 生产级 EventListener 全链路耗时埋点实战 当线上出现“接口 P95 耗时从 300ms 飙升到 2.4s”时，只在拦截器里打一个总耗时根本无法定位瓶颈——到底是 LocalDNS 劫持超时、TCP 建连丢包重传、TLS 握手协商慢、连接池排队等待，还是 服务端 TTFB（首字节时间）慢？ OkHttp 提供的 EventListener 贯穿单个 RealCall 的完整生命周期（覆盖 24+ 个细粒度事件回调），能以 纳秒级精度（System.nanoTime()） 拆解每个网络阶段的真实开销。 全链路 6 大黄金指标公式与排障归因 指标名称 精确计算公式（起止回调） 健康参考值（4G/5G） 异常升高时的首要排查方向 DNS 解析耗时 dnsEnd - dnsStart &lt; 40 ms（命中缓存 0ms） 运营商 LocalDNS 抖动/IPv6 探测卡顿；引入 HttpDNS 预解析与并行降级。 TCP 建连耗时 secureConnectStart（或 connectEnd）- connectStart 30 ~ 120 ms（1 RTT） 复用率低（检查 connectionReused）、跨运营商路由、弱网 SYN 重传。 TLS 握手耗时 s"
  },
  {
    "module": "第 01 章 · 架构与 EventListener",
    "title": "全链路 6 大黄金指标公式与排障归因",
    "url": "pages/01-architecture-eventlistener.html#sec-1-4-timeline",
    "text": "指标名称 精确计算公式（起止回调） 健康参考值（4G/5G） 异常升高时的首要排查方向 DNS 解析耗时 dnsEnd - dnsStart &lt; 40 ms（命中缓存 0ms） 运营商 LocalDNS 抖动/IPv6 探测卡顿；引入 HttpDNS 预解析与并行降级。 TCP 建连耗时 secureConnectStart（或 connectEnd）- connectStart 30 ~ 120 ms（1 RTT） 复用率低（检查 connectionReused）、跨运营商路由、弱网 SYN 重传。 TLS 握手耗时 secureConnectEnd - secureConnectStart 40 ~ 160 ms（TLS"
  },
  {
    "module": "第 02 章 · Dispatcher 并发调度",
    "title": "2.1 三大队列模型与无界 SynchronousQueue 线程池设计精髓",
    "url": "pages/02-dispatcher-concurrency.html#sec-2-1",
    "text": "2.1 三大队列模型与无界 SynchronousQueue 线程池设计精髓 当你调用 client.newCall(request).enqueue(callback) 时，请求并非直接扔进线程池听天由命，而是进入 Dispatcher 的 “三队列 + 双阈值流控状态机”。它是 OkHttp 在移动设备有限 CPU、内存和蜂窝网络带宽下实现高吞吐与防雪崩的第一道闸门。 三大 ArrayDeque 队列职责全景 队列字段 元素类型 核心职责与生命周期 是否受 64/5 流控 readyAsyncCalls ArrayDeque&lt;AsyncCall&gt; 异步等待队列。当全局并发达到 maxRequests 或同 Host 并发达到 maxRequestsPerHost 时，新入队的异步请求在此按 FIFO 顺序排队等待晋升。 ✅ 严格受控 runningAsyncCalls ArrayDeque&lt;AsyncCall&gt; 正在 executorService 中运行的异步请求（包含刚被取消但 finally 尚未执行完毕的请求）。结束后在 finished() 中移出并触发下一次晋升。 ✅ 严格受控 runningSyncCalls ArrayDeque&lt;Re"
  },
  {
    "module": "第 02 章 · Dispatcher 并发调度",
    "title": "三大 ArrayDeque 队列职责全景",
    "url": "pages/02-dispatcher-concurrency.html#sec-2-1-queues",
    "text": "队列字段 元素类型 核心职责与生命周期 是否受 64/5 流控 readyAsyncCalls ArrayDeque&lt;AsyncCall&gt; 异步等待队列。当全局并发达到 maxRequests 或同 Host 并发达到 maxRequestsPerHost 时，新入队的异步请求在此按 FIFO 顺序排队等待晋升。 ✅ 严格受控 runningAsyncCalls ArrayDeque&lt;AsyncCall&gt; 正在 executorService 中运行的异步请求（包含刚被取消但 finally 尚未执行完毕的请求）。结束后在 finished() 中移出并触发下一次晋升。 ✅ 严格受控 runningSyncC"
  },
  {
    "module": "第 02 章 · Dispatcher 并发调度",
    "title": "为什么线程池是 ThreadPoolExecutor(0, MAX_VALUE, 60s, SynchronousQueue)？",
    "url": "pages/02-dispatcher-concurrency.html#sec-2-1-executor",
    "text": "初看 Dispatcher.executorService 的源码构造参数，很多开发者会大吃一惊：这不就是阿里巴巴规约明令禁止的 CachedThreadPool 吗？为什么 OkHttp 敢这样写？ kotlin okhttp3/Dispatcher.kt — 默认线程池构造源码 复制 @get:Synchronized @get:JvmName(\"executorService\") val executorService: ExecutorService get() { if (executorServiceOrNull == null) { executorServiceOrNull = ThreadPoolExecutor("
  },
  {
    "module": "第 02 章 · Dispatcher 并发调度",
    "title": "2.2 promoteAndExecute() 锁外派发与单域计数源码深潜",
    "url": "pages/02-dispatcher-concurrency.html#sec-2-2",
    "text": "2.2 promoteAndExecute() 锁外派发与单域计数源码深潜 OkHttp 4.x 在 Dispatcher.kt 中打磨了三个堪称并发教科书级别的源码细节：① 共享 AtomicInteger 单域计数；② 严格锁外调用 executeOn() 防死锁；③ idleCallback 空闲通知也在锁外触发。 逐行精读 enqueue() / promoteAndExecute() / finished() kotlin okhttp3/Dispatcher.kt (4.12.x 核心源码精简注解) 复制 internal fun enqueue(call: AsyncCall) { synchronized(this) { readyAsyncCalls.add(call) // ① 非 WebSocket 请求：复用同 Host 已存在的 AtomicInteger 计数器，后续晋升 O(1) 判定！ // 注意：WebSocket 属于长连接，不占用同域普通 HTTP 请求的 maxRequestsPerHost 配额！ if (!call.call.forWebSocket) { val existingCall = findExistingCallWithHos"
  },
  {
    "module": "第 02 章 · Dispatcher 并发调度",
    "title": "逐行精读 enqueue() / promoteAndExecute() / finished()",
    "url": "pages/02-dispatcher-concurrency.html#sec-2-2-source",
    "text": "kotlin okhttp3/Dispatcher.kt (4.12.x 核心源码精简注解) 复制 internal fun enqueue(call: AsyncCall) { synchronized(this) { readyAsyncCalls.add(call) // ① 非 WebSocket 请求：复用同 Host 已存在的 AtomicInteger 计数器，后续晋升 O(1) 判定！ // 注意：WebSocket 属于长连接，不占用同域普通 HTTP 请求的 maxRequestsPerHost 配额！ if (!call.call.forWebSocket) { val existingCall = findE"
  },
  {
    "module": "第 02 章 · Dispatcher 并发调度",
    "title": "AsyncCall.run() 异常处理与线程命名追踪",
    "url": "pages/02-dispatcher-concurrency.html#sec-2-2-asynccall",
    "text": "每个 AsyncCall 在 run() 时都会将当前工作线程名临时改写为 \"OkHttp ${redactedUrl()}\"（脱敏去除 Query 参数防止泄露隐私），执行完 finally 块恢复原线程名并调用 dispatcher.finished(this)。这就意味着：当你抓取 Android ANR / Tombstone 线程堆栈时，只要看到线程名 OkHttp https://api.example.com/...，就能立刻知道该线程当时正阻塞在哪个具体接口！"
  },
  {
    "module": "第 02 章 · Dispatcher 并发调度",
    "title": "2.3 动态调优与自定义 Dispatcher 实战：根治高并发图片阻塞",
    "url": "pages/02-dispatcher-concurrency.html#sec-2-3",
    "text": "2.3 动态调优与自定义 Dispatcher 实战：根治高并发图片阻塞 在实际业务中，Dispatcher 最常引发的两类线上性能问题，都源于默认阈值 maxRequestsPerHost = 5 与业务流量形态不匹配： 🔥 线上高频陷阱：HTTP/2 下 maxRequestsPerHost = 5 导致的“假卡顿” 假设你的首页 Feeds 同时发起 4 个业务接口 + 12 张 Glide 图片（Glide 集成了 OkHttpUrlLoader），并且全部挂在同一个加速域名 m.example.com 下。尽管服务端已全量升级 HTTP/2（单条 TCP 连接支持 100 路并发流），但 OkHttp 上层 Dispatcher 的 maxRequestsPerHost = 5 依然会把第 6~16 个请求生生拦在 readyAsyncCalls 队列里干等！你在第 5 章的并发与连接池交互模拟器中可以直观复现这一现象。 不同业务场景的 Dispatcher 调优配方 业务场景 推荐 maxRequests 推荐 maxRequestsPerHost 架构补充建议 纯 HTTP/1.1 传统接口 64 5 ~ 8 HTTP/1.1 每个并发独占 1 条物理 TCP，单域开太"
  },
  {
    "module": "第 02 章 · Dispatcher 并发调度",
    "title": "不同业务场景的 Dispatcher 调优配方",
    "url": "pages/02-dispatcher-concurrency.html#sec-2-3-tuning",
    "text": "业务场景 推荐 maxRequests 推荐 maxRequestsPerHost 架构补充建议 纯 HTTP/1.1 传统接口 64 5 ~ 8 HTTP/1.1 每个并发独占 1 条物理 TCP，单域开太大反而引发大量冷握手与连接淘汰抖动。 HTTP/2 主域名（Feeds + 多并发 API） 64 ~ 96 12 ~ 16 单条 H2 TCP 即可复用百流，适当放大单域并发可大幅压缩首屏瀑布流总耗时。 图片加载 / 短视频预加载（Glide/ExoPlayer） 32 ~ 64 10 ~ 16 强烈建议图片 CDN 与核心 API 域名分离；若必须同域，应使用独立派生 Dispatcher 防止图片预加载饿死登录/支付核心接"
  },
  {
    "module": "第 02 章 · Dispatcher 并发调度",
    "title": "生产实战：核心 API 与图片下载隔离的自定义 Dispatcher 方案",
    "url": "pages/02-dispatcher-concurrency.html#sec-2-3-custom",
    "text": "注意一个极易忽略的细节：baseClient.newBuilder() 默认会共享父实例的 Dispatcher！如果你希望给 Glide 图片加载或大文件下载共享底层 RealConnectionPool（复用 TCP/TLS 连接），但拥有独立的 Dispatcher 并发配额防止互相挤占 maxRequestsPerHost，可以在 newBuilder() 时单独注入新 Dispatcher，并复用同一个有监控能力的 ExecutorService： kotlin 共享连接池 + 独立流控配额（防止图片预加载阻塞核心业务 API） 复制 object NetworkDispatchers { /** 统一带名称与异常处理的工"
  },
  {
    "module": "第 03 章 · 洋葱责任链与拦截器",
    "title": "3.1 七层洋葱责任链全景与 RealCall 装配顺序",
    "url": "pages/03-interceptor-chain-builtin.html#sec-3-1",
    "text": "3.1 七层洋葱责任链全景与 RealCall 装配顺序 责任链模式（Chain of Responsibility）是 OkHttp 整个架构最优雅、最富扩展性的脊梁。无论是同步 execute() 还是异步 enqueue()，最终都会汇聚到 RealCall.getResponseWithInterceptorChain()，按不可逆的严格顺序装配全部拦截器，再像剥洋葱一样：Request 从外向内逐层增强，到达底层 Socket 拿到响应后，Response 再从内向外逐层回溯加工。 RealInterceptorChain.proceed() 七层洋葱责任链全景（下行 Request / 上行 Response） ⬇ Request 逐层增强 ⬆ Response 逐层回溯 0. Application Interceptors 只执行 1 次｜注入公共头/加签/业务日志｜不感知重试与 302 1. RetryAndFollowUpInterceptor while(true) 循环｜路由失败恢复｜301/302 重定向｜401 Authenticator 2. BridgeInterceptor 补全 Host/Connection/UA/Accept-Encoding:"
  },
  {
    "module": "第 03 章 · 洋葱责任链与拦截器",
    "title": "3.2 RealInterceptorChain.proceed() 递归引擎与 4 道契约防线",
    "url": "pages/03-interceptor-chain-builtin.html#sec-3-2",
    "text": "3.2 RealInterceptorChain.proceed() 递归引擎与 4 道契约防线 RealInterceptorChain.proceed() 绝不是简单的 interceptors[index].intercept(next)。每推进一层，它都会通过 copy(index = index + 1) 生成一个新的不可变 Chain 实例，并嵌入 4 道极其严密的防御性契约校验，确保任何自定义拦截器越权破坏网络流都会第一时间暴露崩溃： kotlin okhttp3/internal/connection/RealCall.kt &amp; RealInterceptorChain.kt (4.12.x 源码) 复制 // RealCall.kt — 装配 7 层责任链（顺序严禁颠倒） internal fun getResponseWithInterceptorChain(): Response { val interceptors = mutableListOf&lt;Interceptor&gt;() interceptors += client.interceptors // 0. 用户自定义应用拦截器 interceptors += RetryAndFollow"
  },
  {
    "module": "第 03 章 · 洋葱责任链与拦截器",
    "title": "高阶技巧：利用 Chain.withReadTimeout() 实现单接口动态超时",
    "url": "pages/03-interceptor-chain-builtin.html#sec-3-2-dynamic-timeout",
    "text": "仔细看上面 RealInterceptorChain 的字段：connectTimeoutMillis、readTimeoutMillis、writeTimeoutMillis 都是挂在 Chain 上的！这意味着你不需要为了某 1 个慢导出接口去额外派生一个 OkHttpClient，只需在应用拦截器中读取自定义注解或 Header，通过 chain.withReadTimeout(...) 即可对单次请求精准生效： kotlin 基于 Retrofit @Headers 或 Request.tag 的单接口动态超时拦截器 复制 // 在 Retrofit 接口上按需声明：@Headers(\"X-Read-Timeout-Sec:"
  },
  {
    "module": "第 03 章 · 洋葱责任链与拦截器",
    "title": "3.3 应用拦截器 vs 网络拦截器本质差异与选型铁律",
    "url": "pages/03-interceptor-chain-builtin.html#sec-3-3",
    "text": "3.3 应用拦截器 vs 网络拦截器本质差异与选型铁律 面试与线上代码评审中，分不清 addInterceptor()（应用拦截器）与 addNetworkInterceptor()（网络拦截器）是最高频的架构失误。掌握下面 6 维对照表，选型永不踩坑： 对比维度 应用拦截器 addInterceptor() 网络拦截器 addNetworkInterceptor() 在责任链中的位置 最外层（RetryAndFollowUpInterceptor 之前） 紧贴 CallServerInterceptor（ConnectInterceptor 之后） 单次 Call 执行次数 严格执行 1 次（哪怕中途发生 3 次 302 重定向或路由失败重试） 每次真正发往网络都执行 1 次（重定向/重试执行 多次；命中强缓存执行 0 次） 是否允许短路或自重试 ✅ 允许（Mock 数据、本地离线降级、按业务码重试均可直接操作） ❌ 严禁短路、严禁循环重试（check(calls == 1) 直接抛 IllegalStateException） 能否改写 Host / Port ✅ 允许（动态环境切服、主备域名容灾切换） ❌ 严禁修改（sameHostAndPort() 校验失败直接崩溃） 能否获"
  },
  {
    "module": "第 03 章 · 洋葱责任链与拦截器",
    "title": "3.4 五大内置拦截器协作总览与自定义拦截器红线",
    "url": "pages/03-interceptor-chain-builtin.html#sec-3-4",
    "text": "3.4 五大内置拦截器协作总览与自定义拦截器红线 五大内置拦截器构成了本书第二篇的核心内容，下表给出它们的全局协作地图与对应精读章节导航： 序号 内置拦截器 下行（Request 阶段）职责 上行（Response 阶段）职责 精读章节 ① RetryAndFollowUpInterceptor 开启 while(true) 循环，建立 ExchangeFinder 上下文。 捕获可恢复路由/IO 异常自动切 IP 重试；处理 301/302/307/308/401/407/408/503，上限 20 次。 第 4 章 ② BridgeInterceptor 补全 Host、Connection、UA、Content-Length/chunked、CookieJar 与 Accept-Encoding: gzip。 持久化 Set-Cookie；若开启透明 Gzip，用 GzipSource 解压并移除 Content-Encoding/Length。 第 4 章 ③ CacheInterceptor 查 DiskLruCache，经 CacheStrategy 决策：命中强缓存直接短路，过期则注入 If-None-Match。 处理 304 合并新头与本地 Body；200 可缓存"
  },
  {
    "module": "第 04 章 · 重试、桥接与编解码",
    "title": "4.1 RetryAndFollowUpInterceptor：20 次容灾重试与重定向状态机",
    "url": "pages/04-retry-bridge-callserver.html#sec-4-1",
    "text": "4.1 RetryAndFollowUpInterceptor：20 次容灾重试与重定向状态机 RetryAndFollowUpInterceptor 是内置责任链的第一道关卡。它内部维护一个 while (true) 循环，核心承担两大高可用职责：① 异常恢复（recover()）：建连或收发发生可恢复网络异常时自动切换备选路由重试；② 协议追问（followUpRequest()）：面对 301/302/307/308 重定向、401/407 鉴权质询、408/503 临时超时自动构造后续请求继续下钻，上限为 MAX_FOLLOW_UPS = 20。 RetryAndFollowUpInterceptor 状态机（异常恢复 recover + 20 次 followUp 循环） while (true) 入口 enterNetworkInterceptorExchange() realChain.proceed(request) Bridge → Cache → Connect → CallServer 抛出 RouteException / IOException recover(e, call, request, requestSendStarted) ① client.re"
  },
  {
    "module": "第 04 章 · 重试、桥接与编解码",
    "title": "源码精读：isRecoverable() 的安全边界与幂等保护",
    "url": "pages/04-retry-bridge-callserver.html#sec-4-1-recover",
    "text": "自动重试是一把双刃剑——对“还没发出字节的 TCP 建连失败”重试绝对安全；但如果一个“支付扣款 POST”请求已经发到服务端、只是读回包超时，盲目自动重试就会导致重复扣款事故！看看 OkHttp 4.12.x 如何通过 requestSendStarted 精准划定安全红线： kotlin okhttp3/internal/http/RetryAndFollowUpInterceptor.kt (核心安全边界源码) 复制 private fun isRecoverable(e: IOException, requestSendStarted: Boolean): Boolean { // 1. 协议违例（如响应格式非法、Chunk"
  },
  {
    "module": "第 04 章 · 重试、桥接与编解码",
    "title": "4.2 BridgeInterceptor：协议头补全、Cookie 桥接与透明 Gzip 解压陷阱",
    "url": "pages/04-retry-bridge-callserver.html#sec-4-2",
    "text": "4.2 BridgeInterceptor：协议头补全、Cookie 桥接与透明 Gzip 解压陷阱 开发者构造一个 Request.Builder().url(\"https://api.example.com/user\").build() 时，只写了短短一行 URL，并没有写 Host、Connection、Accept-Encoding、Content-Length 或 Cookie。正是 BridgeInterceptor 默默把“简陋的应用层请求”翻译成“完全符合 RFC 规范的线上 HTTP 报文”，并在回溯时把原始压缩响应还原给业务层。 kotlin okhttp3/internal/http/BridgeInterceptor.kt (4.12.x 完整核心逻辑) 复制 override fun intercept(chain: Interceptor.Chain): Response { val userRequest = chain.request() val requestBuilder = userRequest.newBuilder() // ① 根据 RequestBody 补全 Content-Type 与传输长度头 val body = userRequ"
  },
  {
    "module": "第 04 章 · 重试、桥接与编解码",
    "title": "4.3 CallServerInterceptor 与 Http1ExchangeCodec 编解码内核",
    "url": "pages/04-retry-bridge-callserver.html#sec-4-3",
    "text": "4.3 CallServerInterceptor 与 Http1ExchangeCodec 编解码内核 走完所有前置拦截器后，请求终于抵达责任链的终点站——CallServerInterceptor。它不再调用 chain.proceed()，而是直接操作由 ConnectInterceptor 注入的 Exchange（内部持有 ExchangeCodec 接口，按协商协议分别实现为 Http1ExchangeCodec 与 Http2ExchangeCodec）。 CallServerInterceptor 的 5 步核心协议交互 发送请求行与请求头：调用 exchange.writeRequestHeaders(request) 写入 Socket 缓冲。 Expect: 100-continue 探路机制（大文件上传神器）：如果请求带有 RequestBody 且 Header 包含 Expect: 100-continue，CallServerInterceptor 会先 flushRequest() 把头发出，然后停下来等待服务端回复： 若服务端同意接收，返回 100 Continue，客户端再开始发送几十 MB 的 RequestBody； 若服务端直接拒收（如 To"
  },
  {
    "module": "第 04 章 · 重试、桥接与编解码",
    "title": "CallServerInterceptor 的 5 步核心协议交互",
    "url": "pages/04-retry-bridge-callserver.html#sec-4-3-callserver",
    "text": "发送请求行与请求头：调用 exchange.writeRequestHeaders(request) 写入 Socket 缓冲。 Expect: 100-continue 探路机制（大文件上传神器）：如果请求带有 RequestBody 且 Header 包含 Expect: 100-continue，CallServerInterceptor 会先 flushRequest() 把头发出，然后停下来等待服务端回复： 若服务端同意接收，返回 100 Continue，客户端再开始发送几十 MB 的 RequestBody； 若服务端直接拒收（如 Token 过期返回 401 或文件过大返回 413 Payload Too Large"
  },
  {
    "module": "第 04 章 · 重试、桥接与编解码",
    "title": "Http1ExchangeCodec 如何界定 HTTP/1.1 报文边界与连接归还？",
    "url": "pages/04-retry-bridge-callserver.html#sec-4-3-http1codec",
    "text": "在 HTTP/1.1 Keep-Alive 长连接上，多份请求和响应紧紧挨在同一条 TCP 字节流里。OkHttp 必须极其精确地知道“上一条响应的最后一个字节在哪里结束”，才能把干净的连接安全归还 RealConnectionPool。Http1ExchangeCodec 根据响应头选用 3 种不同的 Okio Source 实现： 响应边界类型 对应 Source 实现类 结束判定方式 能否 Keep-Alive 复用连接 定长响应（含 Content-Length: N） FixedLengthSource 内部计数器 bytesRemaining 严格递减至 0 时调用 responseBodyComplete() 归还连接"
  },
  {
    "module": "第 05 章 · 寻址与连接池内核",
    "title": "5.1 ConnectInterceptor 与 ExchangeFinder 五级寻址漏斗",
    "url": "pages/05-connection-pool-finder.html#sec-5-1",
    "text": "5.1 ConnectInterceptor 与 ExchangeFinder 五级寻址漏斗 ConnectInterceptor 源码本身只有不到 20 行，却直接触发了 OkHttp 复用率高达 90% 的心脏引擎：RealCall.initExchange(chain) → ExchangeFinder.find()。 kotlin okhttp3/internal/connection/ConnectInterceptor.kt (完整核心源码) 复制 object ConnectInterceptor : Interceptor { @Throws(IOException::class) override fun intercept(chain: Interceptor.Chain): Response { val realChain = chain as RealInterceptorChain // 委托 RealCall.initExchange() → ExchangeFinder 获取/创建 RealConnection 与 ExchangeCodec val exchange = realChain.call.initExchange(chain) // 将已绑"
  },
  {
    "module": "第 05 章 · 寻址与连接池内核",
    "title": "RouteSelector 多 IP 容灾与 isHealthy() 1ms 探活源码",
    "url": "pages/05-connection-pool-finder.html#sec-5-1-routeselector",
    "text": "当一个域名经 DNS 解析返回多个 IP（例如双机房 IPv4/IPv6 地址 [IP_1, IP_2, IP_3]）时： 失败路由自动降级（RouteDatabase）：若 IP_1 建连超时抛出 RouteException，全局共享的 RouteDatabase 立即把 Route(IP_1) 放入 failedRoutes 黑名单。重试时 RouteSelector 会优先尝试健康的 IP_2、IP_3，把黑名单路由推迟到 postponedRoutes 末尾作为最后兜底；一旦某次兜底成功，RouteDatabase.connected(route) 自动将其洗白移出黑名单。 半开连接探测（RealConnection.is"
  },
  {
    "module": "第 05 章 · 寻址与连接池内核",
    "title": "5.2 RealConnectionPool 清理引擎与弱引用泄漏自检内核",
    "url": "pages/05-connection-pool-finder.html#sec-5-2",
    "text": "5.2 RealConnectionPool 清理引擎与弱引用泄漏自检内核 大多数人只背过“默认连接池保留 5 个空闲连接、最长存活 5 分钟（ConnectionPool(5, 5, TimeUnit.MINUTES)）”，但真正决定线上稳定性的，是它的 TaskRunner 精确唤醒清理算法 与 CallReference 弱引用泄漏自检机制。 后台单任务 TaskRunner 清理源码深潜 OkHttp 4.x 全面抛弃了 3.x 的阻塞 wait(nanos) 后台常驻清理线程，改为挂载到全局共享的 TaskRunner。每当新连接入池或请求归还连接，触发一次 cleanup(now)，并精确计算下一次需要唤醒的纳秒延迟（若连接池彻底清空，返回 -1L 停止调度，实现 零后台 CPU 唤醒）： kotlin okhttp3/internal/connection/RealConnectionPool.kt (4.12.x 清理引擎源码) 复制 fun cleanup(now: Long): Long { var inUseConnectionCount = 0 var idleConnectionCount = 0 var longestIdleConnection: Rea"
  },
  {
    "module": "第 05 章 · 寻址与连接池内核",
    "title": "后台单任务 TaskRunner 清理源码深潜",
    "url": "pages/05-connection-pool-finder.html#sec-5-2-cleanup",
    "text": "OkHttp 4.x 全面抛弃了 3.x 的阻塞 wait(nanos) 后台常驻清理线程，改为挂载到全局共享的 TaskRunner。每当新连接入池或请求归还连接，触发一次 cleanup(now)，并精确计算下一次需要唤醒的纳秒延迟（若连接池彻底清空，返回 -1L 停止调度，实现 零后台 CPU 唤醒）： kotlin okhttp3/internal/connection/RealConnectionPool.kt (4.12.x 清理引擎源码) 复制 fun cleanup(now: Long): Long { var inUseConnectionCount = 0 var idleConnectionCount = 0 "
  },
  {
    "module": "第 05 章 · 寻址与连接池内核",
    "title": "惊艳源码：CallReference 弱引用如何精准定位未关闭 ResponseBody？",
    "url": "pages/05-connection-pool-finder.html#sec-5-2-leak",
    "text": "Java/Kotlin 的 finalize() 既不可靠又严重拖慢 GC。OkHttp 另辟蹊径：当 RealCall 启动时提前抓拍当前线程的创建堆栈 callStackTrace，并在绑定 RealConnection 时把一个 CallReference(realCall, callStackTrace) : WeakReference&lt;RealCall&gt; 放进 connection.calls 列表。如果业务忘记关流，当外部不再持有该 Call 并发生一次 GC 后，reference.get() 会变成 null： kotlin pruneAndGetAllocationCount() — 弱引用抓漏与自愈止"
  },
  {
    "module": "第 05 章 · 寻址与连接池内核",
    "title": "5.3 交互式实验室：连接池与 Dispatcher 并发调度模拟器",
    "url": "pages/05-connection-pool-finder.html#sec-5-3",
    "text": "5.3 交互式实验室：连接池与 Dispatcher 并发调度模拟器 结合第 2 章与本章源码，调整下方瞬时并发请求数、目标域名数、Dispatcher 双阈值、协商协议（HTTP/1.1 vs HTTP/2）与连接池 maxIdleConnections，实时推演 runningAsyncCalls、队列积压、峰值物理 TCP/TLS Socket 数、连接池淘汰抖动以及整批请求完成耗时： ⚡ OkHttp Dispatcher &amp; RealConnectionPool 并发模拟器 实时算法推演 瞬时并发请求数24 个 请求分散的目标 Host 数 1 个主域名（单域高并发） 2 个域名（API + CDN） 4 个域名（多业务子域） 8 个域名（广泛聚合） Dispatcher.maxRequests64 Dispatcher.maxRequestsPerHost5 底层协商协议 (ALPN) HTTP/1.1 Keep-Alive (1 Stream / TCP) HTTP/2 多路复用 (100 Streams / TCP) ConnectionPool.maxIdleConnections5 单请求平均耗时 (含 RTT)120 ms 立即执行 (runningAs"
  },
  {
    "module": "第 06 章 · HTTP/2 多路复用引擎",
    "title": "6.1 HTTP/1.1 Keep-Alive 队头阻塞 vs HTTP/2 二进制帧多路复用",
    "url": "pages/06-http2-multiplexing.html#sec-6-1",
    "text": "6.1 HTTP/1.1 Keep-Alive 队头阻塞 vs HTTP/2 二进制帧多路复用 OkHttp 会在 HTTPS 的 TLS 握手 ClientHello 阶段通过 ALPN（Application-Layer Protocol Negotiation） 扩展向服务端宣告支持的协议列表 [h2, http/1.1]，无需额外 RTT 即可自动升级为 HTTP/2。这两种协议在 OkHttp 连接池中的行为天差地别——根源在于 RealConnection.allocationLimit（单条 TCP 连接允许同时承载的最大活跃 Call 数量）： HTTP/1.1 Keep-Alive（allocationLimit = 1）：HTTP/1.1 是纯文本顺序协议，没有帧标识，同一时刻一条 TCP 连接只能串行服务 1 个请求/响应。如果前一个慢接口 2 秒才吐响应，后续请求只能干等（应用层队头阻塞）或另起炉灶新建第 2、第 3 条物理 TCP+TLS 连接。 HTTP/2 多路复用（allocationLimit = SETTINGS_MAX_CONCURRENT_STREAMS，常见 100~128）：将所有 HTTP 报文拆分为带 31-bit Stream ID（"
  },
  {
    "module": "第 06 章 · HTTP/2 多路复用引擎",
    "title": "6.2 Http2Connection 与 Http2Stream 帧分发源码精要",
    "url": "pages/06-http2-multiplexing.html#sec-6-2",
    "text": "6.2 Http2Connection 与 Http2Stream 帧分发源码精要 当 ALPN 协商出 Protocol.HTTP_2 后，RealConnection.startHttp2() 会构造一个 Http2Connection，先向服务端发送 24 字节连接序言（\"PRI * HTTP/2.0\\r\\n\\r\\nSM\\r\\n\\r\\n\"）与客户端初始 SETTINGS 帧，随后启动唯一的后台读循环线程 ReaderRunnable。 OkHttp 内核处理的 7 类核心 HTTP/2 帧 帧类型（Type） Stream ID OkHttp 核心处理类与工程意义 HEADERS (0x1) 奇数流 ID 承载经 HPACK 压缩后的请求/响应头；若同时带 END_STREAM 标志，表示无 Body（如 GET 请求），流直接半关闭。 DATA (0x0) 奇数流 ID 承载请求体或响应体分片（默认最大单帧 16384 字节），受连接级与流级双重滑动窗口约束。 SETTINGS (0x4) 0（连接级） 同步 MAX_CONCURRENT_STREAMS（直接更新 RealConnection.allocationLimit）、INITIAL_WINDOW_SIZE 与 MA"
  },
  {
    "module": "第 06 章 · HTTP/2 多路复用引擎",
    "title": "OkHttp 内核处理的 7 类核心 HTTP/2 帧",
    "url": "pages/06-http2-multiplexing.html#sec-6-2-frames",
    "text": "帧类型（Type） Stream ID OkHttp 核心处理类与工程意义 HEADERS (0x1) 奇数流 ID 承载经 HPACK 压缩后的请求/响应头；若同时带 END_STREAM 标志，表示无 Body（如 GET 请求），流直接半关闭。 DATA (0x0) 奇数流 ID 承载请求体或响应体分片（默认最大单帧 16384 字节），受连接级与流级双重滑动窗口约束。 SETTINGS (0x4) 0（连接级） 同步 MAX_CONCURRENT_STREAMS（直接更新 RealConnection.allocationLimit）、INITIAL_WINDOW_SIZE 与 MAX_FRAME_SIZE。 WINDOW_"
  },
  {
    "module": "第 06 章 · HTTP/2 多路复用引擎",
    "title": "单读线程分发 + Http2Stream 线程同步模型",
    "url": "pages/06-http2-multiplexing.html#sec-6-2-reader",
    "text": "kotlin okhttp3/internal/http2/Http2Connection.kt &amp; Http2Stream.kt 核心流控源码 复制 // 1. Http2Connection.writeData() — 连接级滑动窗口流控核心（发送 DATA 帧前） @Throws(IOException::class) fun writeData(streamId: Int, outFinished: Boolean, buffer: Buffer?, byteCount: Long) { var byteCount = byteCount while (byteCount &gt; 0L) { var toWrite"
  },
  {
    "module": "第 06 章 · HTTP/2 多路复用引擎",
    "title": "6.3 HPACK 头部压缩、双层滑动窗口与 pingInterval 保活实战",
    "url": "pages/06-http2-multiplexing.html#sec-6-3",
    "text": "6.3 HPACK 头部压缩、双层滑动窗口与 pingInterval 保活实战 HPACK（Hpack.kt）：如何把几百字节 HTTP 头压成几个字节？ 移动端业务请求中，每个接口都携带大量重复冗余的 Header（:method: POST、:scheme: https、User-Agent、几百字节的 Cookie 与 Authorization）。HTTP/1.1 每次都明文重复传输，而 OkHttp 内置的 Hpack.Reader / Hpack.Writer 通过三重压缩将头部流量削减 70% ~ 90%： 静态表（Static Table，61 个高频固定索引）：例如 :method: GET 直接编码为 1 字节索引 2，:status: 200 编码为索引 8。 动态表（Dynamic Table，默认 4096 字节 FIFO 环形缓冲）：首条请求发出 Authorization: Bearer eyJhbG... 后，两端同步将其缓存进动态表分配索引号（如 62）；该连接上的第 2~1000 条请求只需发送 1 字节整数 62 即可代表整个数百字节的 JWT Token！ 静态 Huffman 编码：对动态出现的新 Header 键值按字符出现频率做哈夫曼压"
  },
  {
    "module": "第 06 章 · HTTP/2 多路复用引擎",
    "title": "HPACK（Hpack.kt）：如何把几百字节 HTTP 头压成几个字节？",
    "url": "pages/06-http2-multiplexing.html#sec-6-3-hpack",
    "text": "移动端业务请求中，每个接口都携带大量重复冗余的 Header（:method: POST、:scheme: https、User-Agent、几百字节的 Cookie 与 Authorization）。HTTP/1.1 每次都明文重复传输，而 OkHttp 内置的 Hpack.Reader / Hpack.Writer 通过三重压缩将头部流量削减 70% ~ 90%： 静态表（Static Table，61 个高频固定索引）：例如 :method: GET 直接编码为 1 字节索引 2，:status: 200 编码为索引 8。 动态表（Dynamic Table，默认 4096 字节 FIFO 环形缓冲）：首条请求发出 Autho"
  },
  {
    "module": "第 06 章 · HTTP/2 多路复用引擎",
    "title": "pingInterval 防运营商 NAT 黑洞 + HTTP/2 的终极边界（TCP HoL）",
    "url": "pages/06-http2-multiplexing.html#sec-6-3-ping",
    "text": "🔥 弱网黑洞解药：为什么 HTTP/2 生产必配 pingInterval(30, TimeUnit.SECONDS)？ 移动运营商基站与家用路由器为了节省公网端口资源，通常会在一条 TCP 连接静默 60 ~ 120 秒 后直接丢弃 NAT 映射表且不向手机发任何 FIN/RST 包。当用户停留在文章页阅读 2 分钟后点击点赞，OkHttp 从连接池取出这条看似“健康”的 HTTP/2 连接发出 HEADERS 帧，数据包被运营商网关静默丢弃，用户只能干等 15 秒触发 SocketTimeoutException！ 在 OkHttpClient.Builder() 配置 .pingInterval(30, TimeUnit.SE"
  },
  {
    "module": "第 07 章 · HTTP 缓存与 DiskLru",
    "title": "7.1 RFC 7234 HTTP 缓存协议与自动失效机制",
    "url": "pages/07-http-cache-disklru.html#sec-7-1",
    "text": "7.1 RFC 7234 HTTP 缓存协议与自动失效机制 OkHttp 的磁盘缓存并非简单的“URL → JSON 字符串”键值缓存，而是严格遵循 RFC 7234（HTTP/1.1 Caching） 实现的完整协议状态机。工程落地前必须吃透三条核心协议规则： 只缓存 GET 请求：只有 GET 方法且响应状态码属于可缓存集合（200/203/204/300/301/308/404/405/410/414/501，或带显式 max-age/Expires 头的 302/307）才会被写入 DiskLruCache。 非幂等写操作自动失效旧缓存：当你对同一个 URL 发起 POST / PUT / PATCH / DELETE / MOVE 请求时，CacheInterceptor 会自动调用 cache.remove(request) 失效该 URL 对应的旧 GET 缓存，确保读写一致性。 Vary 头维度校验：如果服务端返回了 Vary: Accept-Language, User-Agent，OkHttp 命中缓存时会严格比对新旧请求中所有 Vary 指定头的值是否完全一致（如果返回 Vary: * 则永不命中缓存）。 强缓存 vs 协商缓存（Conditional Requ"
  },
  {
    "module": "第 07 章 · HTTP 缓存与 DiskLru",
    "title": "强缓存 vs 协商缓存（Conditional Request）核心 Header 对照",
    "url": "pages/07-http-cache-disklru.html#sec-7-1-strong-vs-cond",
    "text": "缓存阶段 服务端响应头 客户端请求头（OkHttp 自动处理） 网络开销与结果 强缓存（Fresh） Cache-Control: max-age=60Expires: Wed, 21 Oct ...（优先级低于 max-age） 可配合 min-fresh=N / max-stale=N 调整新鲜度容忍区间 0 字节网络传输！CacheInterceptor 直接短路返回本地缓存，跳过 ConnectInterceptor 与所有网络拦截器。 协商缓存（Stale → 304） ETag: \"w/8a91c\"（优先级更高）Last-Modified: ... OkHttp 自动注入：If-None-Match: \"w/8a91c\""
  },
  {
    "module": "第 07 章 · HTTP 缓存与 DiskLru",
    "title": "7.2 CacheStrategy.Factory.compute() 状态机与旁路写盘源码",
    "url": "pages/07-http-cache-disklru.html#sec-7-2",
    "text": "7.2 CacheStrategy.Factory.compute() 状态机与旁路写盘源码 CacheInterceptor 把所有 RFC 7234 的时间计算与指令解析全部委托给 CacheStrategy.Factory(nowMillis, request, cacheResponse).compute()，最终输出核心二元组 CacheStrategy(networkRequest: Request?, cacheResponse: Response?)： CacheStrategy.Factory.compute() 决策状态机（RFC 7234 全分支） 1. cache.get(request) 查找本地缓存 无缓存 / 非可缓存 / 缺 TLS 握手 仅走网络 (netReq, null) 若请求带 only-if-cached → 直接合成 504 Unsatisfiable Request 命中缓存且满足 isCacheable 2. 计算缓存年龄 age 与新鲜度 age + minFresh &lt; fresh + maxStale ? 且双方均无 no-cache / 显式条件头 YES · 强缓存新鲜！ 强缓存短路 (null, cacheResp)"
  },
  {
    "module": "第 07 章 · HTTP 缓存与 DiskLru",
    "title": "CacheInterceptor.intercept() 旁路 Tee 流写入源码精析",
    "url": "pages/07-http-cache-disklru.html#sec-7-2-source",
    "text": "当你下载一个 10MB 的可缓存文件时，OkHttp 绝不会把 10MB 全塞进内存再落盘，而是通过 cacheWritingResponse(cacheRequest, response) 构建一个双路分流 Source（Tee Source）：业务线程每从 Socket 读出 8KB，CacheInterceptor 就利用 Okio Buffer.copyTo() 顺手把这 8KB 写进 DiskLruCache 临时文件，读到 EOF 时原子 commit()；如果业务中途放弃读流直接 close()，则自动 abort() 清理半成品！ kotlin okhttp3/internal/cache/CacheIntercep"
  },
  {
    "module": "第 07 章 · HTTP 缓存与 DiskLru",
    "title": "7.3 DiskLruCache 双文件结构与弱网离线强制缓存实战",
    "url": "pages/07-http-cache-disklru.html#sec-7-3",
    "text": "7.3 DiskLruCache 双文件结构与弱网离线强制缓存实战 DiskLruCache .0 / .1 双文件与 journal 事务防损坏 OkHttp 磁盘缓存目录下由一个 journal 操作日志文件和若干以 URL 的 MD5 十六进制哈希 命名的双文件对组成： text /data/data/com.example.app/cache/http_disk_cache/ 目录解剖 复制 http_disk_cache/ ├── journal # Append-Only 事务日志（DIRTY / CLEAN / READ / REMOVE） ├── 8a4f9c2e1b7d...e012.0 # ENTRY_METADATA (.0)：URL、方法、Vary 头、状态行、全部响应头、TLS 握手证书链 └── 8a4f9c2e1b7d...e012.1 # ENTRY_BODY (.1)：原始响应体字节流（保留 Gzip 压缩态，大幅省闪存！） 拆成 .0 与 .1 的两大架构红利：① 304 协商命中时 cache.update() 只需重写几百字节的 .0 元数据，彻底避免重新拷贝几 MB 的 .1 响应体；② .1 中直接存放 BridgeInterceptor "
  },
  {
    "module": "第 07 章 · HTTP 缓存与 DiskLru",
    "title": "DiskLruCache .0 / .1 双文件与 journal 事务防损坏",
    "url": "pages/07-http-cache-disklru.html#sec-7-3-disklru",
    "text": "OkHttp 磁盘缓存目录下由一个 journal 操作日志文件和若干以 URL 的 MD5 十六进制哈希 命名的双文件对组成： text /data/data/com.example.app/cache/http_disk_cache/ 目录解剖 复制 http_disk_cache/ ├── journal # Append-Only 事务日志（DIRTY / CLEAN / READ / REMOVE） ├── 8a4f9c2e1b7d...e012.0 # ENTRY_METADATA (.0)：URL、方法、Vary 头、状态行、全部响应头、TLS 握手证书链 └── 8a4f9c2e1b7d...e012.1 # ENT"
  },
  {
    "module": "第 07 章 · HTTP 缓存与 DiskLru",
    "title": "生产实战：离线弱网 max-stale 强制兜底与无头服务端改写",
    "url": "pages/07-http-cache-disklru.html#sec-7-3-offline",
    "text": "很多后端网关默认返回 Cache-Control: no-store 或压根不返回 Cache-Control，导致客户端配了 Cache 却完全不生效。利用 应用拦截器（离线读缓存）+ 网络拦截器（按需改写服务端响应头） 的组合，可为只读资讯/配置接口无侵入实现弱网秒开： kotlin 离线强制缓存 + 弱网 max-stale 双拦截器标准模板 复制 /** 1. 应用拦截器：断网时对允许离线读的 GET 请求自动附加 only-if-cached + max-stale=7d */ class OfflineCacheInterceptor(private val isNetworkAvailable: () -&gt; Bo"
  },
  {
    "module": "第 07 章 · HTTP 缓存与 DiskLru",
    "title": "7.4 交互式实验室：HTTP CacheStrategy 决策模拟器",
    "url": "pages/07-http-cache-disklru.html#sec-7-4",
    "text": "7.4 交互式实验室：HTTP CacheStrategy 决策模拟器 自由组合本地缓存状态、请求端 Cache-Control、服务端 no-cache、ETag / Last-Modified 校验器、max-age 与缓存已存年龄 age，实时观察 OkHttp CacheStrategy.Factory.compute() 返回的精确决策元组与源码分支轨迹： 🧪 OkHttp RFC 7234 CacheStrategy 状态机推演器 源码逻辑等价实现 本地 DiskLruCache 状态 已存在同 URL 的 GET 缓存 本地无缓存 (Cache Miss) 请求端 Cache-Control 指令 默认（无特殊请求指令） no-cache（强制回源校验 / FORCE_NETWORK） no-store（彻底绕过缓存） only-if-cached（断网仅用本地缓存） max-stale=3600（容忍过期 1 小时） 缓存响应头是否含 no-cache 否（允许按 max-age 强缓存） 是（Cache-Control: no-cache，每次必校验） 缓存响应携带的校验器 含 ETag: \"v2-9f8a\"（优先） 仅含 Last-Modified 无 ETag "
  },
  {
    "module": "第 08 章 · Okio 零拷贝与看门狗",
    "title": "8.1 Okio 零拷贝引擎：8KB Segment 链表与分片无锁 SegmentPool",
    "url": "pages/08-okio-zerocopy-timeout.html#sec-8-1",
    "text": "8.1 Okio 零拷贝引擎：8KB Segment 链表与分片无锁 SegmentPool OkHttp 在移动端的内存抖动极低、吞吐远超系统原生 HttpURLConnection，幕后最大功臣就是 Square 同厂打造的 Okio 3.x。传统 JDK BufferedInputStream → ByteArrayOutputStream 在跨层（Socket → Gzip → Cache → JSON 解析）传递字节时，需要反复 new byte[8192] 并执行多次 System.arraycopy() 拷贝，疯狂消耗 CPU 并引发密集 Young GC。 Okio 的 Buffer 彻底抛弃了单一连续大数组，改用 固定 8192 字节（8KB）的 Segment 双向循环链表，并配以 分片无锁 SegmentPool 对象池： Okio 3.x Buffer 双向循环 Segment (8KB) 链表 + 分片无锁 SegmentPool 架构 Source Buffer（双向循环链表：head ←→ Seg #1 ←→ Seg #2 ←→ head） Segment #1 (head · 8192 B) pos=1024 .. limit=6144 shared="
  },
  {
    "module": "第 08 章 · Okio 零拷贝与看门狗",
    "title": "三大核心优化原语与源码设计权衡",
    "url": "pages/08-okio-zerocopy-timeout.html#sec-8-1-zerocopy",
    "text": "① 整块指针移交（Buffer.write(source, byteCount)）：当 OkHttp 从 Socket 读入数据到 source，再交给 CacheInterceptor 或上层消费时，如果移动字节数覆盖完整 Segment，Okio 直接修改双向链表的 prev/next 指针把 Segment 摘下挂到目标链表尾部，时间复杂度 O(1)，0 次字节数组拷贝。 ② 写时共享切分（Segment.split(byteCount)）：若只需移动 Segment 的一部分，Okio 以 SHARE_MINIMUM = 1024 字节 作为性能与内存碎片的黄金权衡点： byteCount &gt;= 1024：新建一个仅几"
  },
  {
    "module": "第 08 章 · Okio 零拷贝与看门狗",
    "title": "8.2 AsyncTimeout 有序链表与 Watchdog 守护线程源码",
    "url": "pages/08-okio-zerocopy-timeout.html#sec-8-2",
    "text": "8.2 AsyncTimeout 有序链表与 Watchdog 守护线程源码 JDK 原生 Socket.setSoTimeout() 存在致命盲区：它只能管住单次 read() 系统调用，却管不住 DNS 阻塞卡死、多次路由重试累计耗时、写缓冲阻塞，以及 弱网慢滴流（服务端每 14 秒吐 1 字节，永远绕过 15 秒 readTimeout！）。OkHttp 的 callTimeout 之所以能做到“无论卡在全链路哪一环，到点必精准打断”，全靠 Okio 的 AsyncTimeout 优先级链表 + Watchdog 看门狗线程。 Okio AsyncTimeout 优先级有序链表 + Watchdog 看门狗精准超时强杀模型 全局有序超时单链表（按剩余到期时间 remainingNanos 升序排列） head (哨兵) ReentrantLock 保护 Node #1 (最快到期!) Call A · 剩余 +120ms Watchdog 精准睡 120ms Node #2 Call B · 剩余 +4.5s enter() 按到期时间插入 Node #3 Call C · 剩余 +28.0s 提前完成 → exit() 摘除 Okio Watchdog 唯一守护线程（全进程共"
  },
  {
    "module": "第 08 章 · Okio 零拷贝与看门狗",
    "title": "8.3 四大超时参数源码生效位置与生产配比指南",
    "url": "pages/08-okio-zerocopy-timeout.html#sec-8-3",
    "text": "8.3 四大超时参数源码生效位置与生产配比指南 线上 50% 的超时疑难杂症都源于混淆了 4 个超时参数的职责边界。下面一张表把每个参数的源码生效点与生产推荐值一次说清： 超时参数 默认值 底层生效位置 普通 API 推荐值 大文件上传/下载推荐值 connectTimeout 10 s Socket.connect(addr, connectTimeout) 单次 TCP 建连超时（弱网过短易误杀，过长拖慢多 IP 切换） 10 s 15 s readTimeout 10 s Socket.soTimeout / Http2Stream.readTimeout，相邻两次收到字节的最大静默间隔 15 s 60 s writeTimeout 10 s Okio SocketAsyncTimeout，单次写满内核发送缓冲区阻塞等待的最大间隔 15 s 60 s callTimeout 0（无限制！） RealCall.timeout (AsyncTimeout)，贯穿 DNS + 重试 + 重定向 + 全量收发的端到端硬超时 30 s（防慢滴流与重试叠加卡死） 0（必须关闭！） 否则大文件传到第 30 秒必被 Watchdog 强杀！"
  },
  {
    "module": "第 09 章 · 安全、HttpDNS 与鉴权",
    "title": "9.1 TLS 1.3 握手优化、CertificatePinner 防抓包与 mTLS 双向认证",
    "url": "pages/09-tls-httpdns-auth-progress.html#sec-9-1",
    "text": "9.1 TLS 1.3 握手优化、CertificatePinner 防抓包与 mTLS 双向认证 移动端高安全与高可用网络四道防线（HttpDNS · TLS 1.3 · 双 Pin · 并发鉴权） ① ResilientHttpDns 实现原生 okhttp3.Dns 内存缓存 0ms 返回多 IP 异常瞬时降级 Dns.SYSTEM ✓ 彻底防运营商 DNS 劫持 ✓ 自动保留原始 TLS SNI ✓ 多 IP 无缝接入 RouteSelector ✓ Cookie 域策略完全不受损 ❌ 严禁 URL 硬替换 IP 丢 SNI → CDN 返回错证书 触发 SSLPeerUnverified ② TLS 1.3 + Conscrypt MODERN_TLS 默认优先 完整握手 2-RTT → 1-RTT 默认 ECDHE 前向保密 ✓ 剔除 RSA/SHA-1/RC4/CBC ✓ Android 10+ 原生零依赖 ✓ 低版本引 Conscrypt 提速 30% ✓ mTLS 支持金融级双向验签 TLS 握手内置 ALPN 0 额外 RTT 同时协商 h2 弱网首包直降 100~300ms ③ 双 Pin 防 MITM 抓包 CertificatePinner 锁定 SPKI "
  },
  {
    "module": "第 09 章 · 安全、HttpDNS 与鉴权",
    "title": "TLS 1.2 vs TLS 1.3 握手优化与 Conscrypt 兼容",
    "url": "pages/09-tls-httpdns-auth-progress.html#sec-9-1-tls",
    "text": "TLS 1.3（Android 10+ 原生支持）：将完整握手从 TLS 1.2 的 2-RTT 压缩为 1-RTT，彻底废除 RSA 静态密钥交换、SHA-1、RC4、CBC 等弱加密套件，强制默认前向保密（ECDHE）。OkHttp 4.x 的 ConnectionSpec.MODERN_TLS 已默认优先协商 TLS 1.3 与 TLS 1.2。 低版本 Android 兼容提速：若需在 Android 5.x~9.x 上启用最新 TLS 1.3 与 BoringSSL 优化，可引入 org.conscrypt:conscrypt-android 并在启动时执行 Security.insertProviderAt(Conscr"
  },
  {
    "module": "第 09 章 · 安全、HttpDNS 与鉴权",
    "title": "CertificatePinner 证书锁定（双 Pin 容灾模板）",
    "url": "pages/09-tls-httpdns-auth-progress.html#sec-9-1-pinner",
    "text": "kotlin CertificatePinner 双 Pin 防抓包配置（主公钥 + 备用/中间 CA 公钥） 复制 // ✅ 生产铁律：务必同时锁定“当前主证书 SPKI 公钥” + “备用公钥/中间 CA 公钥”，防止证书轮换全网瘫痪！ val certPinner = CertificatePinner.Builder() .add(\"api.example.com\", \"sha256/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=\") // 当前主公钥 Pin .add(\"api.example.com\", \"sha256/BBBBBBBBBBBBBBBBBBBBBBBBBBBBBB"
  },
  {
    "module": "第 09 章 · 安全、HttpDNS 与鉴权",
    "title": "双向 TLS 认证（mTLS）与 okhttp-tls 配置实战",
    "url": "pages/09-tls-httpdns-auth-progress.html#sec-9-1-mtls",
    "text": "金融、政企、IoT 设备鉴权常要求服务端反向校验客户端证书（Mutual TLS）。借助官方 com.squareup.okhttp3:okhttp-tls（HandshakeCertificates），可安全组合系统 CA 与企业私有 CA： kotlin 双向 mTLS 认证配置（PKCS12 客户端证书 + 私有 CA 信任锚） 复制 import okhttp3.OkHttpClient import okhttp3.tls.HandshakeCertificates import okhttp3.tls.decodeCertificatePem import java.security.KeyStore import ja"
  },
  {
    "module": "第 09 章 · 安全、HttpDNS 与鉴权",
    "title": "9.2 自定义 Dns 接入 HttpDNS 防劫持与 SNI 适配",
    "url": "pages/09-tls-httpdns-auth-progress.html#sec-9-2",
    "text": "9.2 自定义 Dns 接入 HttpDNS 防劫持与 SNI 适配 运营商 LocalDNS 普遍存在 域名劫持、跨运营商调度不准、TTL 过期卡顿、IPv6 双栈探测超时 等顽疾。实现 OkHttp 原生 Dns 接口接入 HttpDNS，并严格做好 “绕过 HttpDNS 自身域名防递归 + 内存缓存优先 + 异常瞬时降级 Dns.SYSTEM”，可将首屏 DNS 耗时稳定压至 0~5ms： kotlin 生产级 ResilientHttpDns（防递归 + 多 IP 容灾 + 极速降级） 复制 package com.example.app.network.dns import okhttp3.Dns import java.net.InetAddress import java.net.UnknownHostException interface HttpDnsProvider { /** 优先命中内存缓存（0ms 非阻塞），未命中再触发短超时异步预热或同步查询 */ fun resolveCachedOrQuery(hostname: String): List&lt;String&gt; } class ResilientHttpDns( private val htt"
  },
  {
    "module": "第 09 章 · 安全、HttpDNS 与鉴权",
    "title": "9.3 并发安全无感刷 Token（Authenticator）与精准进度条",
    "url": "pages/09-tls-httpdns-auth-progress.html#sec-9-3",
    "text": "9.3 并发安全无感刷 Token（Authenticator）与精准进度条 Authenticator + 互斥锁 + Double-Check + 熔断计数 当首屏并发发起 8 个接口且 AccessToken 刚好过期，8 个请求会同时收到 401 Unauthorized 并并发涌入 Authenticator.authenticate()！工业级实现必须具备 四道保险：① 统计 priorResponse 深度做熔断上限（防服务端故障导致无限循环刷到 20 次）；② 加互斥锁串行刷新；③ 锁内做 Double-Check（对比失败请求携带的旧 Token 与本地最新 Token），后到线程直接复用刚刷新的新 Token；④ 刷新接口必须走无 Authenticator（Authenticator.NONE）的独立派生 Client 防止递归死锁！ kotlin 生产级并发安全 TokenAuthenticator（Double-Check + 熔断保护） 复制 class TokenAuthenticator( private val tokenStore: TokenStore, private val refreshApi: RefreshTokenService //"
  },
  {
    "module": "第 09 章 · 安全、HttpDNS 与鉴权",
    "title": "Authenticator + 互斥锁 + Double-Check + 熔断计数",
    "url": "pages/09-tls-httpdns-auth-progress.html#sec-9-3-authenticator",
    "text": "当首屏并发发起 8 个接口且 AccessToken 刚好过期，8 个请求会同时收到 401 Unauthorized 并并发涌入 Authenticator.authenticate()！工业级实现必须具备 四道保险：① 统计 priorResponse 深度做熔断上限（防服务端故障导致无限循环刷到 20 次）；② 加互斥锁串行刷新；③ 锁内做 Double-Check（对比失败请求携带的旧 Token 与本地最新 Token），后到线程直接复用刚刷新的新 Token；④ 刷新接口必须走无 Authenticator（Authenticator.NONE）的独立派生 Client 防止递归死锁！ kotlin 生产级并发安全 To"
  },
  {
    "module": "第 09 章 · 安全、HttpDNS 与鉴权",
    "title": "上传 &amp; 下载精准进度条（ForwardingSink / ForwardingSource）",
    "url": "pages/09-tls-httpdns-auth-progress.html#sec-9-3-progress",
    "text": "基于 Okio 装饰器基类实现真实传输字节进度监听时，牢记两条生产铁律：① 下载进度包装必须注册在 addNetworkInterceptor()，才能拿到未经过 BridgeInterceptor 透明解压前的真实 Content-Length（避开 -1 陷阱）；② 必须做时间或百分比节流（如每 80ms 回调一次），否则高速 Wi-Fi 下每秒上千次 8KB 回调会把主线程 UI 进度条刷新拖垮掉帧！ kotlin 支持 80ms 节流的 ProgressResponseBody（下载）与 ProgressRequestBody（上传） 复制 fun interface ProgressListener { fun onPro"
  },
  {
    "module": "第 10 章 · 排障、Top 18 与源码索引",
    "title": "10.1 线上网络故障 4 维诊断决策树与弱网提速组合拳",
    "url": "pages/10-perf-pitfalls-appendix.html#sec-10-1",
    "text": "10.1 线上网络故障 4 维诊断决策树与弱网提速组合拳 线上收到“用户反馈转圈超时 / 偶发白屏 / 后台耗电 / OOM 崩溃”告警时，切忌盲目拉大超时或暴力加重试。按照下面 超时与高延迟、泄漏与 FD/OOM、并发排队卡顿、协议与安全异常 四个维度，结合 EventListener 分段指标与系统日志，3 分钟内即可精准锁定根因： OkHttp 线上网络故障 4 维排查决策树（症状 → 观测指标 → 根因与解药） 线上网络异常告警 / 用户反馈 维度 ① 超时与高延迟 查 EventListener 分段 DNS / TCP / TLS / TTFB 哪一段占比 &gt; 60%？ • DNS 慢 → 接 HttpDNS • TCP/TLS 频繁 → 查复用率 • TTFB 高 → 后端/网关慢 • H2 黑洞 → 配 pingInterval 落地止血方案 API 配 callTimeout=30s 防滴流 大文件派生 client 关 callTimeout 升级 TLS 1.3 + HTTP/2 维度 ② 泄漏与 FD/OOM 查 Logcat &amp; /proc/pid/fd 是否含 \"was leaked\" 日志？ 线程名 OkHttp Dispatcher 暴增"
  },
  {
    "module": "第 10 章 · 排障、Top 18 与源码索引",
    "title": "10.2 线上高频踩坑 Top 18（按症状一键筛选）",
    "url": "pages/10-perf-pitfalls-appendix.html#sec-10-2",
    "text": "10.2 线上高频踩坑 Top 18（按症状一键筛选） 以下 18 条踩坑案例全部提炼自大型 Android 应用真实线上故障复盘。点击下方症状标签可快速过滤定位： 全部 Top 18 连接与内存泄漏 超时与重试 并发与弱网性能 缓存与协议 崩溃与拦截器陷阱 #01 · ResponseBody.string() 二次读取崩溃 &amp; 大文件瞬间 OOM崩溃 / OOM 根因：string() 会把整个流一次性读入 String 并在内部 use 关闭底层 BufferedSource，二次读取必抛 IllegalStateException(\"closed\")；对大于 10MB 的响应体调用 string()/bytes() 会直接撑爆堆内存。 正解：小 JSON 只读一次存局部变量；大文件必须用 body.source() 流式拷贝到磁盘 file.sink()。 #02 · 忘记关闭 Response / ResponseBody 导致连接池枯竭与 FD 泄漏严重泄漏 根因：仅检查了 response.code（如非 200 提前 return），底层 Socket 引用一直挂在 RealConnection.calls 无法归还池，直到 GC 触发弱引用告警强杀连接。 ❌"
  },
  {
    "module": "第 10 章 · 排障、Top 18 与源码索引",
    "title": "10.3 20 个核心源码类断点索引表（OkHttp 4.12.x &amp; Okio 3.x）",
    "url": "pages/10-perf-pitfalls-appendix.html#sec-10-3",
    "text": "10.3 20 个核心源码类断点索引表（OkHttp 4.12.x &amp; Okio 3.x） 在 Android Studio 中 Debug 排查网络疑难杂症时，直接按下面 20 个精准类与方法下条件断点，可一步直达真相： # 核心类（包路径精简） 推荐断点方法 源码核心职责与排查价值 01okhttp3.OkHttpClientnewBuilder() / newCall()核验全局单例是否被多次构造、核心池是否正确共享。 02okhttp3.Dispatcherenqueue() / promoteAndExecute()排查请求是否在 readyAsyncCalls 排队卡死与单域并发数。 03okhttp3.internal.connection.RealCallgetResponseWithInterceptorChain()查看完整拦截器装配顺序及 AsyncTimeout 超时启动点。 04okhttp3.internal.http.RealInterceptorChainproceed()跟踪每一层拦截器的 Request 变更与 4 道契约断言校验。 05okhttp3.internal.http.RetryAndFollowUpInterceptorrec"
  },
  {
    "module": "第 10 章 · 排障、Top 18 与源码索引",
    "title": "10.4 架构师级高频深度 QA（8 题直击技术评审与面试）",
    "url": "pages/10-perf-pitfalls-appendix.html#sec-10-4",
    "text": "10.4 架构师级高频深度 QA（8 题直击技术评审与面试） Q1：OkHttp 的 Dispatcher 线程池为什么把核心线程数设为 0、最大线程数设为 Integer.MAX_VALUE？不会 OOM 吗？ 不会。因为 并发闸门不在线程池，而在外层 Dispatcher 的 maxRequests = 64。只有当 runningAsyncCalls.size &lt; maxRequests 且满足单域限制时，AsyncCall 才会被提交给线程池，活跃线程上限天然被封顶在 64 左右。使用 corePoolSize = 0 + keepAlive = 60s + SynchronousQueue 换来了两大优势：① 通过流控的任务无需在线程池内部队列二次排队，零延迟即时执行；② App 进入静默后台 60 秒后，所有网络工作线程自动销毁，零常驻内存占用。 Q2：既然有了 HTTP/2 多路复用，为什么同一域名依然可能出现请求卡顿？如何彻底优化？ 主要存在三类瓶颈：① 上层 Dispatcher.maxRequestsPerHost 默认只有 5，底层连接能跑 100 流但上层只放行 5 个；② TCP 层队头阻塞（TCP HoL）：所有 Stream 仍跑在同一条 TCP "
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#01 · ResponseBody.string() 二次读取崩溃 &amp; 大文件瞬间 OOM",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-1",
    "text": "根因：string() 会把整个流一次性读入 String 并在内部 use 关闭底层 BufferedSource，二次读取必抛 IllegalStateException(\"closed\")；对大于 10MB 的响应体调用 string()/bytes() 会直接撑爆堆内存。 正解：小 JSON 只读一次存局部变量；大文件必须用 body.source() 流式拷贝到磁盘 file.sink()。"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#02 · 忘记关闭 Response / ResponseBody 导致连接池枯竭与 FD 泄漏",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-2",
    "text": "根因：仅检查了 response.code（如非 200 提前 return），底层 Socket 引用一直挂在 RealConnection.calls 无法归还池，直到 GC 触发弱引用告警强杀连接。 ❌ 错误写法：非 200 直接 return 漏关流val resp = client.newCall(req).execute() if (!resp.isSuccessful) return null // 泄漏! return resp.body?.string()"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#03 · 每次请求或每个页面 OkHttpClient() 引发线程/FD 爆炸",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-3",
    "text": "根因：每个独立实例自带专属 Dispatcher 线程池 + RealConnectionPool + TaskRunner 守护线程，既导致连接复用率归零、耗时翻倍，又会突破进程 FD 与线程上限触发 pthread_create failed。 正解：全 App 严格共享一个单例 OkHttpClient，需要差异化超时/拦截器时调用 baseClient.newBuilder() 浅拷贝共享核心池。"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#04 · 拦截器吞掉 IOException 或返回无 Body 的 Response",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-4",
    "text": "根因：自定义拦截器构造缺少 .body(...) 的降级响应，立刻触发 RealInterceptorChain 断言 check(response.body != null) 崩溃；且拦截器抛出未捕获的 RuntimeException 会逃逸 Callback.onFailure() 直接击穿后台线程致 App 闪退！ 正解：合成降级响应必须附带 \"\".toResponseBody(null)；非预期异常按需转为 IOException 抛出走正常失败回调。"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#05 · callTimeout vs readTimeout 误区（慢滴流卡死 / 大文件误杀）",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-5",
    "text": "根因：仅设 readTimeout=10s 却不设 callTimeout，遇弱网慢滴流或 3 次重试叠加可能卡死 60 秒；反之全局单例设 callTimeout=15s 又去下 100MB APK，必在第 15 秒被 Watchdog 强杀报 Canceled。 正解：普通 API 设 callTimeout = 30s；大文件上传/下载通过 baseClient.newBuilder().callTimeout(0, MILLISECONDS).build() 关闭整体硬超时。"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#06 · 默认 maxRequestsPerHost = 5 堵死首页高并发图片/API 加载",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-6",
    "text": "根因：哪怕服务端已升级 HTTP/2（单连接支持 100 并发流），OkHttp 上层 Dispatcher 默认 maxRequestsPerHost = 5 依然会把第 6 个之后的同域请求堵死在 readyAsyncCalls 队列里！ 正解：HTTP/2 主域名调高至 12 ~ 16，并将图片 CDN、埋点上报与核心业务 API 拆分独立 Host 或独立 Dispatcher。"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#07 · 透明 Gzip 解压导致 response.body.contentLength() == -1",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-7",
    "text": "根因：BridgeInterceptor 透明解压 Gzip 时会主动移除 Content-Length 头（压缩前长度不等于解压后字节数），导致应用层计算下载进度出现 bytes / -1 负数或 NaN。 正解：下载进度拦截器必须挂在 addNetworkInterceptor()，或针对大二进制文件显式声明 Accept-Encoding: identity 避免二次压缩。"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#08 · 手动注入 Accept-Encoding: gzip 反而拿到压缩乱码",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-8",
    "text": "根因：一旦调用方自己塞了 Accept-Encoding 头，BridgeInterceptor 判定业务方要自研解压，直接将 transparentGzip 置为 false，把原始 Gzip 二进制字节扔给 Gson 导致 MalformedJsonException。 正解：永远不要手动添加 Accept-Encoding: gzip，完全交给 OkHttp 自动协商与透明解压。"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#09 · 自定义日志/验签拦截器直接消费 body.string() 致下游读空崩溃",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-9",
    "text": "根因：拦截器直接调用 response.body?.string() 打印日志后原样返回 response，下游 Retrofit Converter 再读取时流已被耗尽关闭。 正解：只读预览请调用 response.peekBody(1024L * 1024L).string()（自带克隆缓冲视角与 1MB OOM 保护阈值）。"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#10 · 使用单例 .eventListener(obj) 导致多线程耗时指标严重串包",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-10",
    "text": "根因：通过 .eventListener(singleton) 注册的监听器被所有并发请求共用，成员字段 dnsStartNs 等互相覆盖，算出负数耗时或几十秒假指标。 正解：一律使用 .eventListenerFactory { call -&gt; MetricsEventListener() } 按请求隔离实例。"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#11 · Authenticator 未加并发锁与熔断计数引发 401 刷新风暴",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-11",
    "text": "根因：并发多请求同时 401 触发 N 次刷新互相顶掉新 Token；当服务端 bug 恒回 401 时，缺少 responseCount(response) &gt;= 2 熔断会狂刷满 20 次才报错！ 正解：参照第 9 章模板，加 synchronized + Double-Check + priorResponse 次数熔断，刷新接口使用 Authenticator.NONE 独立 Client。"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#12 · 流式 RequestBody 未重写 isOneShot() = true 导致重试上传空包",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-12",
    "text": "根因：包装了 InputStream 的自定义上传 RequestBody 若未重写 isOneShot()（默认 false），在网络抖动或 401 重试时 OkHttp 二次调用 writeTo()，但此时流已在 EOF，导致发出 0 字节残缺请求！ 正解：不可重读的流式请求体必须重写 override fun isOneShot(): Boolean = true，或改用可重开 File.asRequestBody()。"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#13 · 在网络拦截器中修改 Host/Port 或写重试循环触发 IllegalStateException",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-13",
    "text": "根因：进入网络拦截器前底层 Socket 已按原 Host/Port 建连完毕，RealInterceptorChain.proceed() 强校验 sameHostAndPort() 与 calls == 1，违规直接抛异常。 正解：动态切域名（多环境/主备容灾）和自定义业务重试逻辑，必须放在 应用拦截器（addInterceptor）。"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#14 · 协程取消时未联动 call.cancel() 导致后台继续白跑流量",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-14",
    "text": "根因：在 withContext(Dispatchers.IO) { client.newCall(req).execute() } 中同步阻塞调用，用户切走页面取消协程时，Thread.interrupt() 无法打断普通阻塞 Socket 读取，请求会一直跑到超时白占并发槽位。 正解：用 Retrofit 原生 suspend 或第 1 章的 suspendCancellableCoroutine + invokeOnCancellation { call.cancel() }。"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#15 · 多个 OkHttpClient 指向同一 Cache 目录致 DiskLruCache 损坏",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-15",
    "text": "根因：两个独立构造的 Cache(sameDir, size) 实例并发写同一份 journal 文件，引发锁失效、缓存击穿与磁盘 IO 报错。 正解：严格单例共享 Cache（通过 baseClient.newBuilder() 自动共享）；多进程场景按进程名隔离缓存子目录。"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#16 · 将 URL 域名硬替换为 IP 接入 HttpDNS 引发 HTTPS 证书校验失败",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-16",
    "text": "根因：手动改写 URL 为 https://1.2.3.4/api 并加 Host 头会丢失 TLS SNI 字段，CDN 边缘节点无法匹配对应域名的多租户证书，触发 SSLPeerUnverifiedException 且破坏 Cookie 域策略。 正解：永远通过实现 OkHttp 原生 Dns 接口接入 HttpDNS，保留完整域名与 SNI。"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#17 · HttpLoggingInterceptor.Level.BODY 泄漏进 Release 引发 OOM 与合规事故",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-17",
    "text": "根因：Level.BODY 会将整个请求体与响应体完整缓存在内存 Buffer 中转字符串打印，大文件上传下载立刻 OOM，且在系统 Logcat 裸奔打印用户 Token/隐私数据。 正解：Release 构建彻底移除日志拦截器（或降为 Level.NONE），Debug 包也应对二进制接口跳过 BODY 打印并用 redactHeader(\"Authorization\") 脱敏。"
  },
  {
    "module": "第 10 章 · 高频踩坑",
    "title": "#18 · HTTP/2 长连接未配置 pingInterval 遭遇运营商 NAT 静默断连黑洞",
    "url": "pages/10-perf-pitfalls-appendix.html#pf-18",
    "text": "根因：4G/5G 运营商网关常在连接空闲 60~90 秒后静默回收 NAT 映射而不发 FIN/RST，客户端复用到该 HTTP/2 连接发出的 HEADERS 帧石沉大海，只能死等 readTimeout 超时。 正解：为长连接高频业务配置 .pingInterval(30, TimeUnit.SECONDS)，由 Http2Connection 定期发 8 字节 PING 帧保活与快速探活重建。"
  }
];
