window.HANDBOOK_SEARCH_INDEX = [
  {
    "module": "模块 01 · 架构与规范",
    "title": "1.1 OkHttp 4.x 全景架构与 Retrofit 协作边界",
    "url": "pages/01-basics-client.html#sec-1-1",
    "text": "1.1 OkHttp 4.x 全景架构与 Retrofit 协作边界 OkHttp 4.x 是 Square 使用 纯 Kotlin 重写（保持对 Java 100% 二进制兼容）的现代 HTTP 客户端内核。在 Android 生产工程中，95% 以上的网络栈采用 Retrofit + OkHttp + Okio 三层分层模型。清晰划清三者职责边界，是设计高可用网络基建的第一步： 架构层级 核心职责 关键组件 不应越界做的事 Retrofit 2.x（业务契约层） 通过动态代理（Proxy.newProxyInstance）将接口注解解析为 RequestFactory，完成序列化（Gson/Moshi/Protobuf）与协程/RxJava 适配（CallAdapter）。 ServiceMethod、Converter.Factory、CallAdapter.Factory 不管理 TCP Socket、不处理连接池、不实现 HTTP/2 帧分片与 RFC 缓存协议。 OkHttp 4.12.x（协议传输层） 负责请求调度、拦截器责任链、DNS/路由容灾、HTTP/1.1 &amp; HTTP/2 连接复用、TLS 握手、Gzip 透明解压、RFC 7234 磁盘缓存与重试重定"
  },
  {
    "module": "模块 01 · 架构与规范",
    "title": "1.2 为什么全 App 必须共享单例 OkHttpClient？",
    "url": "pages/01-basics-client.html#sec-1-2",
    "text": "1.2 为什么全 App 必须共享单例 OkHttpClient？ OkHttp 官方文档将 “OkHttpClients Should Be Shared” 放在最显眼的位置，但在真实线上事故中，“每次请求或每个 Repository 各自 OkHttpClient()” 依然是导致 FD 耗尽崩溃（Too many open files）、OOM（pthread_create failed） 以及 弱网延迟飙升 的头号元凶。 重复创建 OkHttpClient 的三大灾难后果 连接池彻底失效（TCP + TLS 握手全量重做）：每个 OkHttpClient 内部持有独立的 ConnectionPool（底层委托 RealConnectionPool）。新建实例意味着无法复用已有长连接，每次 HTTPS 请求都额外付出 1 RTT (TCP) + 1~2 RTT (TLS)，在 4G/弱网下首包延迟直接增加 300ms~900ms，且 HTTP/2 多路复用退化为“每次新建单流”。 线程池与守护线程爆炸：每个 OkHttpClient 都持有独立的 Dispatcher（内部创建无上限的 ThreadPoolExecutor(0, Integer.MAX_VALUE, 60s)）"
  },
  {
    "module": "模块 01 · 架构与规范",
    "title": "重复创建 OkHttpClient 的三大灾难后果",
    "url": "pages/01-basics-client.html#sec-1-2-cost",
    "text": "连接池彻底失效（TCP + TLS 握手全量重做）：每个 OkHttpClient 内部持有独立的 ConnectionPool（底层委托 RealConnectionPool）。新建实例意味着无法复用已有长连接，每次 HTTPS 请求都额外付出 1 RTT (TCP) + 1~2 RTT (TLS)，在 4G/弱网下首包延迟直接增加 300ms~900ms，且 HTTP/2 多路复用退化为“每次新建单流”。 线程池与守护线程爆炸：每个 OkHttpClient 都持有独立的 Dispatcher（内部创建无上限的 ThreadPoolExecutor(0, Integer.MAX_VALUE, 60s)）与 TaskRunner "
  },
  {
    "module": "模块 01 · 架构与规范",
    "title": "正确派生差异化配置：baseClient.newBuilder() 浅拷贝共享池",
    "url": "pages/01-basics-client.html#sec-1-2-newbuilder",
    "text": "当业务确实需要针对“大文件下载（超长读写超时）”、“埋点上报（极短超时）”或“独立鉴权模块”定制不同超时或拦截器时，绝对不要 OkHttpClient.Builder() 重新构造，而是调用 baseClient.newBuilder()。源码证明它会浅拷贝共享所有重型池对象： kotlin okhttp3/OkHttpClient.kt (4.12.x 源码节选) 复制 // OkHttpClient.kt — newBuilder() 保留并共享核心重型组件 open fun newBuilder(): Builder = Builder(this) internal constructor(okHttpClient: OkHt"
  },
  {
    "module": "模块 01 · 架构与规范",
    "title": "1.3 Request / ResponseBody 不可变与流式契约",
    "url": "pages/01-basics-client.html#sec-1-3",
    "text": "1.3 Request / ResponseBody 不可变与流式契约 理解 OkHttp 对象模型的核心只需记住两句话：Request 与 Response（元数据头）是不可变值对象，可安全跨线程共享；ResponseBody 是一次性底层 Socket 字节流，必须被完整消费或显式关闭。 ResponseBody 消费铁律与内存安全 use {} 强制关闭：任何直接调用 client.newCall(req).execute() 的代码，必须使用 Kotlin response.use { ... } 块（等价 Java try-with-resources）。即便业务只检查了 response.code 而不读取 Body，不关闭也会导致底层 TCP 连接无法归还连接池。 string() / bytes() 只能消费一次且严禁用于大文件：调用 body.string() 会将整个响应体一次性读入 JVM 堆内存并在内部 use 自动关流；第二次调用会抛出 IllegalStateException(\"closed\")，而对 50MB 安装包调用 string() 或 bytes() 会瞬间触发 OOM。 大响应体必须流式处理：使用 body.source()（Okio Buf"
  },
  {
    "module": "模块 01 · 架构与规范",
    "title": "ResponseBody 消费铁律与内存安全",
    "url": "pages/01-basics-client.html#sec-1-3-body-contract",
    "text": "use {} 强制关闭：任何直接调用 client.newCall(req).execute() 的代码，必须使用 Kotlin response.use { ... } 块（等价 Java try-with-resources）。即便业务只检查了 response.code 而不读取 Body，不关闭也会导致底层 TCP 连接无法归还连接池。 string() / bytes() 只能消费一次且严禁用于大文件：调用 body.string() 会将整个响应体一次性读入 JVM 堆内存并在内部 use 自动关流；第二次调用会抛出 IllegalStateException(\"closed\")，而对 50MB 安装包调用 string"
  },
  {
    "module": "模块 01 · 架构与规范",
    "title": "同步 execute() vs 异步 enqueue() 与协程取消",
    "url": "pages/01-basics-client.html#sec-1-3-sync-async",
    "text": "维度 同步调用 call.execute() 异步调用 call.enqueue(callback) 执行线程 在当前调用线程阻塞执行（严禁在 Android 主线程调用，会触发 NetworkOnMainThreadException）。 由 Dispatcher.executorService 后台线程池调度执行，回调 onResponse/onFailure 仍在子线程触发。 并发流控 仅登记进 Dispatcher.runningSyncCalls，不受 maxRequests=64 与 maxRequestsPerHost=5 队列限制！ 严格受 maxRequests 与 maxRequestsPerHost 双阈值排队"
  },
  {
    "module": "模块 01 · 架构与规范",
    "title": "1.4 生产级 EventListener 全链路耗时埋点实战",
    "url": "pages/01-basics-client.html#sec-1-4",
    "text": "1.4 生产级 EventListener 全链路耗时埋点实战 当线上出现“接口 P95 耗时从 300ms 飙升到 2.4s”时，只在拦截器里打一个总耗时根本无法定位瓶颈——到底是 LocalDNS 劫持超时、TCP 建连丢包重传、TLS 握手协商慢、连接池排队等待，还是 服务端 TTFB（首字节时间）慢？ OkHttp 提供的 EventListener 贯穿单个 RealCall 的完整生命周期，能以 纳秒级精度（System.nanoTime()） 采集每一个网络阶段的真实开销。 全链路 6 大黄金指标公式 指标名称 精确计算公式（起止回调） 健康参考值（4G/5G） 异常升高时的首要排查方向 DNS 耗时 dnsEnd - dnsStart &lt; 40 ms（命中缓存 0ms） 运营商 LocalDNS 抖动/IPv6 探测卡顿；引入 HttpDNS 并行降级。 TCP 建连耗时 secureConnectStart（或 connectEnd）- connectStart 30 ~ 120 ms（1 RTT） 复用率低（检查 connectionReused）、跨运营商路由、SYN 重传。 TLS 握手耗时 secureConnectEnd - secureConnec"
  },
  {
    "module": "模块 01 · 架构与规范",
    "title": "全链路 6 大黄金指标公式",
    "url": "pages/01-basics-client.html#sec-1-4-timeline",
    "text": "指标名称 精确计算公式（起止回调） 健康参考值（4G/5G） 异常升高时的首要排查方向 DNS 耗时 dnsEnd - dnsStart &lt; 40 ms（命中缓存 0ms） 运营商 LocalDNS 抖动/IPv6 探测卡顿；引入 HttpDNS 并行降级。 TCP 建连耗时 secureConnectStart（或 connectEnd）- connectStart 30 ~ 120 ms（1 RTT） 复用率低（检查 connectionReused）、跨运营商路由、SYN 重传。 TLS 握手耗时 secureConnectEnd - secureConnectStart 40 ~ 160 ms（TLS 1.3 为 1 "
  },
  {
    "module": "模块 02 · 调度与拦截器",
    "title": "2.1 Dispatcher 并发调度器与双阈值流控源码",
    "url": "pages/02-dispatcher-interceptors.html#sec-2-1",
    "text": "2.1 Dispatcher 并发调度器与双阈值流控源码 当你调用 client.newCall(request).enqueue(callback) 时，请求并不是直接丢进线程池胡乱执行，而是进入 Dispatcher 的 三队列 + 双阈值流控状态机。它是 OkHttp 在有限移动设备资源下实现高吞吐与防雪崩的第一道阀门。 三大队列与线程池设计精髓 readyAsyncCalls: ArrayDeque&lt;AsyncCall&gt;：等待执行的异步请求队列（当并发触及 maxRequests 或 maxRequestsPerHost 上限时暂存）。 runningAsyncCalls: ArrayDeque&lt;AsyncCall&gt;：正在线程池中运行的异步请求（含已取消但尚未结束的请求）。 runningSyncCalls: ArrayDeque&lt;RealCall&gt;：正在调用者自身线程运行的同步请求（用于 runningCallsCount() 统计和 cancelAll() 全局取消）。 为什么内置 ThreadPoolExecutor 核心线程数为 0、最大线程数为 Integer.MAX_VALUE 且队列是 SynchronousQueue？ 这与"
  },
  {
    "module": "模块 02 · 调度与拦截器",
    "title": "三大队列与线程池设计精髓",
    "url": "pages/02-dispatcher-interceptors.html#sec-2-1-queues",
    "text": "readyAsyncCalls: ArrayDeque&lt;AsyncCall&gt;：等待执行的异步请求队列（当并发触及 maxRequests 或 maxRequestsPerHost 上限时暂存）。 runningAsyncCalls: ArrayDeque&lt;AsyncCall&gt;：正在线程池中运行的异步请求（含已取消但尚未结束的请求）。 runningSyncCalls: ArrayDeque&lt;RealCall&gt;：正在调用者自身线程运行的同步请求（用于 runningCallsCount() 统计和 cancelAll() 全局取消）。 为什么内置 ThreadPoolExecutor 核心线程数为 "
  },
  {
    "module": "模块 02 · 调度与拦截器",
    "title": "Dispatcher.promoteAndExecute() 源码深潜",
    "url": "pages/02-dispatcher-interceptors.html#sec-2-1-source",
    "text": "OkHttp 4.x 在 Dispatcher 中有两个极具巧思的并发工程细节：① 通过 findExistingCallWithHost(call.host) 让同域名下的所有 AsyncCall 共享同一个 AtomicInteger 计数器，免去 O(N) 遍历统计；② 严格把 executableCalls 收集在 synchronized(this) 锁内，把 executeOn(executorService) 放到锁外执行，彻底杜绝线程池拒绝策略或用户回调反调 Dispatcher 造成死锁。 kotlin okhttp3/Dispatcher.kt (4.12.x 核心源码精简) 复制 internal fun en"
  },
  {
    "module": "模块 02 · 调度与拦截器",
    "title": "2.2 RealInterceptorChain 洋葱责任链与拦截器边界",
    "url": "pages/02-dispatcher-interceptors.html#sec-2-2",
    "text": "2.2 RealInterceptorChain 洋葱责任链与拦截器边界 拦截器责任链（Chain of Responsibility）是 OkHttp 整个架构最优雅的脊梁。不管是同步 execute() 还是异步 enqueue()，最终都会汇聚到 RealCall.getResponseWithInterceptorChain()，按严格顺序装配所有拦截器，然后以递归推进方式穿过洋葱的每一层。 RealInterceptorChain.proceed() 七层洋葱责任链全景（下行 Request / 上行 Response） ⬇ Request 逐层增强 ⬆ Response 逐层回溯 0. Application Interceptors 只执行 1 次｜注入公共头/加签/业务日志｜不感知重试与 302 1. RetryAndFollowUpInterceptor while(true) 循环｜路由失败恢复｜301/302 重定向｜401 Authenticator 2. BridgeInterceptor 补全 Host/Connection/UA/Accept-Encoding:gzip｜读写 CookieJar｜透明解压 Gzip 3. CacheInterceptor"
  },
  {
    "module": "模块 02 · 调度与拦截器",
    "title": "RealCall 装配与 RealInterceptorChain.proceed() 严密校验",
    "url": "pages/02-dispatcher-interceptors.html#sec-2-2-chain-source",
    "text": "RealInterceptorChain.proceed() 并非简单的 interceptors[index].intercept(next)，它在源码中加入了 4 道极其严格的契约防线，确保任何自定义拦截器越权破坏网络流都会立刻抛出 IllegalStateException： kotlin okhttp3/internal/http/RealInterceptorChain.kt (4.12.x 核心源码) 复制 // RealCall.kt — 装配全链路拦截器（顺序不可逆！） internal fun getResponseWithInterceptorChain(): Response { val interceptor"
  },
  {
    "module": "模块 02 · 调度与拦截器",
    "title": "应用拦截器（Application）vs 网络拦截器（Network）本质差异",
    "url": "pages/02-dispatcher-interceptors.html#sec-2-2-app-vs-net",
    "text": "对比维度 应用拦截器 addInterceptor() 网络拦截器 addNetworkInterceptor() 在链中的位置 最外层（RetryAndFollowUpInterceptor 之前） 紧贴 CallServerInterceptor（ConnectInterceptor 之后） 单次 Call 执行次数 严格执行 1 次（哪怕中途发生 3 次重定向或失败重试） 每次真正发往网络的请求都执行 1 次（重定向/重试会执行 多次；命中强缓存执行 0 次） 是否允许短路返回 ✅ 允许（例如 Mock 数据、离线直接返回本地兜底响应，无需调 proceed()） ❌ 严禁短路，也严禁重试循环（源码 check(calls ="
  },
  {
    "module": "模块 02 · 调度与拦截器",
    "title": "2.3 五大内置拦截器逐行核心逻辑拆解",
    "url": "pages/02-dispatcher-interceptors.html#sec-2-3",
    "text": "2.3 五大内置拦截器逐行核心逻辑拆解 OkHttp 真正强大的原因，在于它把 HTTP/1.1、HTTP/2、缓存、连接池、重试重定向这 5 块复杂逻辑完全解耦为 5 个高度内聚的内置拦截器。 ① RetryAndFollowUpInterceptor：故障自愈与重定向引擎 路由级异常恢复（recover()）：捕获下游抛出的 RouteException（建连阶段失败）与 IOException（收发阶段失败），满足以下 全部 4 条 才自动重试： client.retryOnConnectionFailure == true； 若请求体已经发出（requestSendStarted == true），要求 RequestBody.isOneShot() == false（非一次性流）； 异常属于可恢复类型：ProtocolException（协议违例）、SSLHandshakeException（证书校验失败）、SSLPeerUnverifiedException（主机名不匹配）一律不重试；SocketTimeoutException 仅在建连阶段可重试（!requestSendStarted）； ExchangeFinder.retryAfterFailure() 确认路由表"
  },
  {
    "module": "模块 02 · 调度与拦截器",
    "title": "① RetryAndFollowUpInterceptor：故障自愈与重定向引擎",
    "url": "pages/02-dispatcher-interceptors.html#sec-2-3-retry",
    "text": "路由级异常恢复（recover()）：捕获下游抛出的 RouteException（建连阶段失败）与 IOException（收发阶段失败），满足以下 全部 4 条 才自动重试： client.retryOnConnectionFailure == true； 若请求体已经发出（requestSendStarted == true），要求 RequestBody.isOneShot() == false（非一次性流）； 异常属于可恢复类型：ProtocolException（协议违例）、SSLHandshakeException（证书校验失败）、SSLPeerUnverifiedException（主机名不匹配）一律不重试；Sock"
  },
  {
    "module": "模块 02 · 调度与拦截器",
    "title": "② BridgeInterceptor：应用协议与网络协议的翻译官",
    "url": "pages/02-dispatcher-interceptors.html#sec-2-3-bridge",
    "text": "请求增强（发网前）：补齐 Content-Type、Content-Length 或 Transfer-Encoding: chunked、Host、Connection: Keep-Alive、User-Agent（如 okhttp/4.12.0），并从 CookieJar.loadForRequest() 加载 Cookie。 透明 Gzip 协商（极其关键的源码细节！）：只有当用户自己没有手动加 Accept-Encoding 且没有 Range 分片头时，BridgeInterceptor 才会自动注入 Accept-Encoding: gzip 并打标 transparentGzip = true。 响应解压（回溯时）：将"
  },
  {
    "module": "模块 02 · 调度与拦截器",
    "title": "③ CacheInterceptor：RFC 7234 缓存决策与短路阀",
    "url": "pages/02-dispatcher-interceptors.html#sec-2-3-cache",
    "text": "根据 CacheStrategy.Factory.compute() 返回的二元组 (networkRequest, cacheResponse) 决定走向（模块四将展开完整状态机源码与模拟器）： networkRequest == null &amp;&amp; cacheResponse == null：如设置了 only-if-cached 但本地无缓存，直接合成 504 Unsatisfiable Request 返回； networkRequest == null &amp;&amp; cacheResponse != null：强缓存命中！直接短路返回，跳过 ConnectInterceptor、网络拦截器与 CallS"
  },
  {
    "module": "模块 02 · 调度与拦截器",
    "title": "④ ConnectInterceptor：极简外壳，重型内核",
    "url": "pages/02-dispatcher-interceptors.html#sec-2-3-connect",
    "text": "它的源码总共不到 20 行，却触发了 OkHttp 最复杂的连接调度引擎（详见模块三）： kotlin okhttp3/internal/connection/ConnectInterceptor.kt (几乎完整源码) 复制 object ConnectInterceptor : Interceptor { @Throws(IOException::class) override fun intercept(chain: Interceptor.Chain): Response { val realChain = chain as RealInterceptorChain // 核心：委托 RealCall.initExchang"
  },
  {
    "module": "模块 02 · 调度与拦截器",
    "title": "⑤ CallServerInterceptor：真正触碰 Socket 的终点站",
    "url": "pages/02-dispatcher-interceptors.html#sec-2-3-callserver",
    "text": "作为责任链最后一环，它不再调用 chain.proceed()，而是直接操作由 ConnectInterceptor 注入的 Exchange（屏蔽了 Http1ExchangeCodec 与 Http2ExchangeCodec 的协议差异）： 调用 exchange.writeRequestHeaders(request) 写入请求行与请求头； 若存在 RequestBody：先检查是否带 Expect: 100-continue 头（用于大文件上传前先探路，若服务端直接回 401/413 就省下整份 Body 流量）；再处理双工流（isDuplex()，HTTP/2 边发边收）或常规单工写完并 close() 请求流； 调用 "
  },
  {
    "module": "模块 03 · 连接池与 H2",
    "title": "3.1 ExchangeFinder 五级连接查找与 RouteSelector 多 IP 容灾",
    "url": "pages/03-connection-pool-http2.html#sec-3-1",
    "text": "3.1 ExchangeFinder 五级连接查找与 RouteSelector 多 IP 容灾 为什么 OkHttp 在弱网下既能保持极高复用率，又能在单个机房 IP 故障时秒级自动切流？核心全在 ConnectInterceptor 背后驱动的两大组件：ExchangeFinder（5 级连接获取漏斗） 与 RouteSelector（代理 + DNS 多 IP 路由容灾器）。 ExchangeFinder.findConnection() 5 级优先获取漏斗 每次需要底层连接发送 HTTP 请求时，ExchangeFinder 按成本从低到高依次尝试 5 个层级，绝不轻易发起昂贵的 TCP + TLS 握手： 第 1 级：复用当前 RealCall 已持有的连接（例如 302 重定向到同域名同端口，且连接未关闭、未标记 noNewExchanges）。 第 2 级：无路由精确匹配——直接扫描 RealConnectionPool（callAcquirePooledConnection(address, call, routes = null, requireMultiplexed = false)）。若命中地址完全一致且还有并发配额的 RealConnection，零 DNS、"
  },
  {
    "module": "模块 03 · 连接池与 H2",
    "title": "ExchangeFinder.findConnection() 5 级优先获取漏斗",
    "url": "pages/03-connection-pool-http2.html#sec-3-1-five-tiers",
    "text": "每次需要底层连接发送 HTTP 请求时，ExchangeFinder 按成本从低到高依次尝试 5 个层级，绝不轻易发起昂贵的 TCP + TLS 握手： 第 1 级：复用当前 RealCall 已持有的连接（例如 302 重定向到同域名同端口，且连接未关闭、未标记 noNewExchanges）。 第 2 级：无路由精确匹配——直接扫描 RealConnectionPool（callAcquirePooledConnection(address, call, routes = null, requireMultiplexed = false)）。若命中地址完全一致且还有并发配额的 RealConnection，零 DNS、零握手直接"
  },
  {
    "module": "模块 03 · 连接池与 H2",
    "title": "RouteSelector 与 RouteDatabase 黑名单自动容灾",
    "url": "pages/03-connection-pool-http2.html#sec-3-1-routeselector",
    "text": "当一个域名解析出 3 个 IP（[IP_1, IP_2, IP_3]），如果 IP_1 所在机房网络抖动导致建连超时： RealConnection 抛出 RouteException，OkHttpClient 全局共享的 RouteDatabase 会将 Route(IP_1) 加入 failedRoutes 黑名单集合。 RetryAndFollowUpInterceptor 捕获异常后立即触发下一次循环，RouteSelector 会优先分发未被拉黑的 IP_2、IP_3，并将 IP_1 降级放到 postponedRoutes 队列末尾作为最后兜底。 一旦某次兜底尝试 IP_1 恢复连通，RouteDatabase.conn"
  },
  {
    "module": "模块 03 · 连接池与 H2",
    "title": "3.2 RealConnectionPool 清理引擎与弱引用泄漏自检",
    "url": "pages/03-connection-pool-http2.html#sec-3-2",
    "text": "3.2 RealConnectionPool 清理引擎与弱引用泄漏自检 很多开发者只知道默认连接池参数是 最多保留 5 个空闲连接、最长存活 5 分钟（ConnectionPool(5, 5, TimeUnit.MINUTES)），却不知道 OkHttp 底层如何精准判断一个连接究竟是“空闲中”还是“正在被使用”，以及它是如何揪出业务层忘记调用 response.close() 的内存/FD 泄漏代码的。 后台单任务 TaskRunner 清理引擎源码 OkHttp 4.x 废弃了 3.x 的阻塞等待 wait(nanos) 线程模型，改为统一基于 TaskRunner 调度轻量级 cleanupTask。每当新连接入池或请求归还连接时，触发一次调度，cleanup(now) 返回下一次需要唤醒的精确纳秒间隔（若池已空返回 -1L 自动休眠，零后台 CPU 消耗）： kotlin okhttp3/internal/connection/RealConnectionPool.kt (4.12.x 核心源码) 复制 fun cleanup(now: Long): Long { var inUseConnectionCount = 0 var idleConnectionCount = 0"
  },
  {
    "module": "模块 03 · 连接池与 H2",
    "title": "后台单任务 TaskRunner 清理引擎源码",
    "url": "pages/03-connection-pool-http2.html#sec-3-2-cleanup",
    "text": "OkHttp 4.x 废弃了 3.x 的阻塞等待 wait(nanos) 线程模型，改为统一基于 TaskRunner 调度轻量级 cleanupTask。每当新连接入池或请求归还连接时，触发一次调度，cleanup(now) 返回下一次需要唤醒的精确纳秒间隔（若池已空返回 -1L 自动休眠，零后台 CPU 消耗）： kotlin okhttp3/internal/connection/RealConnectionPool.kt (4.12.x 核心源码) 复制 fun cleanup(now: Long): Long { var inUseConnectionCount = 0 var idleConnectionCount = "
  },
  {
    "module": "模块 03 · 连接池与 H2",
    "title": "惊艳设计：CallReference 弱引用自动揪出未关闭 ResponseBody 泄漏！",
    "url": "pages/03-connection-pool-http2.html#sec-3-2-leak",
    "text": "当你执行 val resp = client.newCall(req).execute() 却忘记调用 resp.close() 时，RealConnection.calls 列表里会一直挂着这条 Call 的引用。由于 calls 存的是 WeakReference&lt;RealCall&gt;（子类 CallReference），并且创建 RealCall 时提前抓取了当前线程堆栈 callStackTrace： kotlin pruneAndGetAllocationCount() — 弱引用泄漏自检源码 复制 private fun pruneAndGetAllocationCount(connection: RealCo"
  },
  {
    "module": "模块 03 · 连接池与 H2",
    "title": "3.3 HTTP/1.1 Keep-Alive vs HTTP/2 多路复用帧分片内核",
    "url": "pages/03-connection-pool-http2.html#sec-3-3",
    "text": "3.3 HTTP/1.1 Keep-Alive vs HTTP/2 多路复用帧分片内核 OkHttp 会在 TLS 握手阶段通过 ALPN（Application-Layer Protocol Negotiation） 扩展自动与服务端协商协议（Protocol.HTTP_2 优先于 Protocol.HTTP_1_1）。理解二者在底层连接占用与并发行为上的根本差异，才能用好连接池与并发参数。 HTTP/1.1 Keep-Alive 队头阻塞 vs HTTP/2 单连接二进制帧多路复用（OkHttp 内核对比） HTTP/1.1 Keep-Alive（allocationLimit = 1） 同一时刻 1 条 TCP 连接仅能服务 1 个请求，并发 N 需建 N 条 TCP TCP #1 Req A → Resp A 等待 A 完成 复用发 Req D TCP #2 新建握手 + Req B 空闲滞留池中（最多留 5 条） TCP #3 新建握手 + Req C 高并发时多次 TCP+TLS 握手 Http1ExchangeCodec · 文本明文头 · 易受队头阻塞 HTTP/2 多路复用（allocationLimit = maxConcurrentStreams） 同域名共享 "
  },
  {
    "module": "模块 03 · 连接池与 H2",
    "title": "Http2Connection 与 Http2Stream 源码精要",
    "url": "pages/03-connection-pool-http2.html#sec-3-3-h2-internals",
    "text": "allocationLimit 动态决定并发能力：在 RealConnection.startHttp2() 收到服务端发来的 SETTINGS 帧后，allocationLimit 会从 HTTP/1.1 的硬编码 1 动态更新为服务端宣告的 SETTINGS_MAX_CONCURRENT_STREAMS（Nginx/Envoy 常见为 100 或 128）。 双层滑动窗口流控（Flow Control）：HTTP/2 为了防止某个大文件下载流把整条 TCP 接收缓冲区塞满饿死小 API 请求，实现了 连接级窗口（Http2Connection.writeBytesMaximum） 与 流级窗口（Http2Stream.write"
  },
  {
    "module": "模块 03 · 连接池与 H2",
    "title": "3.4 交互式实验室：连接池与 Dispatcher 并发调度模拟器",
    "url": "pages/03-connection-pool-http2.html#sec-3-4",
    "text": "3.4 交互式实验室：连接池与 Dispatcher 并发调度模拟器 调整下方并发请求数、目标域名数、Dispatcher 双阈值、协议（HTTP/1.1 vs HTTP/2）与连接池 maxIdleConnections，实时观察 runningAsyncCalls、排队积压、实际创建的物理 TCP/TLS 连接数以及瓶颈所在： ⚡ OkHttp Dispatcher &amp; RealConnectionPool 并发模拟器 实时算法推演 瞬时并发请求数24 个 请求分散的目标 Host 数 1 个主域名（单域高并发） 2 个域名（API + CDN） 4 个域名（多业务子域） 8 个域名（广泛聚合） Dispatcher.maxRequests64 Dispatcher.maxRequestsPerHost5 底层协商协议 (ALPN) HTTP/1.1 Keep-Alive (1 Stream / TCP) HTTP/2 多路复用 (100 Streams / TCP) ConnectionPool.maxIdleConnections5 单请求平均耗时 (含 RTT)120 ms 立即执行 (runningAsyncCalls) 5 受限单域阈值 队列积压 (readyA"
  },
  {
    "module": "模块 04 · 缓存状态机",
    "title": "4.1 RFC 7234 HTTP 缓存协议核心精要",
    "url": "pages/04-cache-strategy.html#sec-4-1",
    "text": "4.1 RFC 7234 HTTP 缓存协议核心精要 OkHttp 的磁盘缓存并非简单的“URL → JSON 字符串”键值缓存，而是严格遵循 RFC 7234（HTTP/1.1 Caching） 标准实现的完整协议引擎。它只对 GET 请求（且状态码为 200/203/204/300/301/308/404/405/410/414/501 等可缓存状态码，或带显式过期头的 302/307）生效；而对 POST/PUT/PATCH/DELETE 等非幂等写操作，OkHttp 还会自动失效（invalidate）同 URL 下的旧 GET 缓存，保证数据一致性。 强缓存 vs 协商缓存（Conditional Request）核心 Header 对照 缓存阶段 服务端响应头 客户端请求头（OkHttp 自动处理） 网络开销与结果 强缓存（Fresh） Cache-Control: max-age=60Expires: Wed, 21 Oct ...（优先级低于 max-age） 可配合 min-fresh=N / max-stale=N 调整新鲜度容忍区间 0 字节网络传输！CacheInterceptor 直接短路返回本地缓存，不触碰 Socket。 协商缓存（Stale → 304"
  },
  {
    "module": "模块 04 · 缓存状态机",
    "title": "强缓存 vs 协商缓存（Conditional Request）核心 Header 对照",
    "url": "pages/04-cache-strategy.html#sec-4-1-strong-vs-cond",
    "text": "缓存阶段 服务端响应头 客户端请求头（OkHttp 自动处理） 网络开销与结果 强缓存（Fresh） Cache-Control: max-age=60Expires: Wed, 21 Oct ...（优先级低于 max-age） 可配合 min-fresh=N / max-stale=N 调整新鲜度容忍区间 0 字节网络传输！CacheInterceptor 直接短路返回本地缓存，不触碰 Socket。 协商缓存（Stale → 304） ETag: \"w/8a91c\"（优先级更高）Last-Modified: ... OkHttp 自动注入：If-None-Match: \"w/8a91c\"If-Modified-Since: ."
  },
  {
    "module": "模块 04 · 缓存状态机",
    "title": "4.2 CacheStrategy.Factory.compute() 完整决策状态机",
    "url": "pages/04-cache-strategy.html#sec-4-2",
    "text": "4.2 CacheStrategy.Factory.compute() 完整决策状态机 CacheInterceptor 本身几乎不包含复杂的协议判断逻辑，它把全部决策委托给 CacheStrategy.Factory(nowMillis, request, cacheResponse).compute()，最终输出核心二元组 CacheStrategy(networkRequest: Request?, cacheResponse: Response?)： CacheStrategy.Factory.compute() 决策状态机（RFC 7234 全分支） 1. cache.get(request) 查找本地缓存 无缓存 / 非可缓存 / 缺 TLS 握手 仅走网络 (netReq, null) 若请求带 only-if-cached → 直接合成 504 Unsatisfiable Request 命中缓存且满足 isCacheable 2. 计算缓存年龄 age 与新鲜度 age + minFresh &lt; fresh + maxStale ? 且双方均无 no-cache / 显式条件头 YES · 强缓存新鲜！ 强缓存短路 (null, cacheResp) 直接返回"
  },
  {
    "module": "模块 04 · 缓存状态机",
    "title": "CacheInterceptor.intercept() 旁路流式写入源码精析",
    "url": "pages/04-cache-strategy.html#sec-4-2-source",
    "text": "当你从网络下载一个 10MB 的可缓存文件时，OkHttp 不会等 10MB 全下载完再塞进内存写盘，而是用 cacheWritingResponse(cacheRequest, response) 构建一个双路分流 Source（Tee Source）：业务线程每从 Socket 读出 8KB，CacheInterceptor 就顺手把它零拷贝写进 DiskLruCache 的临时脏文件里，读到 EOF 时原子 commit()！ kotlin okhttp3/internal/cache/CacheInterceptor.kt (核心逻辑提炼) 复制 val cacheCandidate = cache?.get(chain.r"
  },
  {
    "module": "模块 04 · 缓存状态机",
    "title": "4.3 底层 DiskLruCache 双文件结构与弱网离线缓存实战",
    "url": "pages/04-cache-strategy.html#sec-4-3",
    "text": "4.3 底层 DiskLruCache 双文件结构与弱网离线缓存实战 DiskLruCache 双文件存储格式（.0 与 .1） OkHttp 磁盘缓存目录下由一个 journal 操作日志文件和若干以 URL 的 MD5 哈希命名的双文件对组成： text /data/data/com.example.app/cache/http_disk_cache/ 目录解剖 复制 http_disk_cache/ ├── journal # Append-Only 事务日志（DIRTY / CLEAN / READ / REMOVE） ├── 8a4f9c2e1b7d...e012.0 # ENTRY_METADATA (.0)：URL、请求方法、Vary 头、状态行、全部响应头、TLS 证书链 └── 8a4f9c2e1b7d...e012.1 # ENTRY_BODY (.1)：原始响应体字节流（未解压前的高压缩比原样存储！） 为什么拆分成 .0 和 .1 两个独立文件？ 为了实现 304 协商缓存的极速原地更新！当服务端返回 304 Not Modified 时，cache.update() 只需要重写几百字节的 .0 元数据文件（刷新 Date/Cache-Control/ETag）"
  },
  {
    "module": "模块 04 · 缓存状态机",
    "title": "DiskLruCache 双文件存储格式（.0 与 .1）",
    "url": "pages/04-cache-strategy.html#sec-4-3-disklru",
    "text": "OkHttp 磁盘缓存目录下由一个 journal 操作日志文件和若干以 URL 的 MD5 哈希命名的双文件对组成： text /data/data/com.example.app/cache/http_disk_cache/ 目录解剖 复制 http_disk_cache/ ├── journal # Append-Only 事务日志（DIRTY / CLEAN / READ / REMOVE） ├── 8a4f9c2e1b7d...e012.0 # ENTRY_METADATA (.0)：URL、请求方法、Vary 头、状态行、全部响应头、TLS 证书链 └── 8a4f9c2e1b7d...e012.1 # ENTRY_BO"
  },
  {
    "module": "模块 04 · 缓存状态机",
    "title": "生产实战：离线弱网强制缓存与服务端无 Cache-Control 改写",
    "url": "pages/04-cache-strategy.html#sec-4-3-offline",
    "text": "很多后端网关默认给所有 API 返回 Cache-Control: no-store 或压根不返回 Cache-Control，导致客户端配置了 Cache 却完全不生效。利用 应用拦截器（离线降级）+ 网络拦截器（改写响应缓存头） 的黄金组合，可以在不改后端的前提下为只读配置/资讯接口开启弱网离线缓存： kotlin 离线强制缓存 + 弱网 max-stale 双拦截器实战 复制 /** 1. 应用拦截器：断网时对标记允许离线读的 GET 请求自动附加 max-stale 兜底 */ class OfflineCacheInterceptor(private val isNetworkAvailable: () -&gt; Boo"
  },
  {
    "module": "模块 04 · 缓存状态机",
    "title": "4.4 交互式实验室：HTTP CacheStrategy 决策模拟器",
    "url": "pages/04-cache-strategy.html#sec-4-4",
    "text": "4.4 交互式实验室：HTTP CacheStrategy 决策模拟器 组合不同的请求 Cache-Control 指令、服务端 max-age、缓存已存时长 age 与校验头，实时推演 OkHttp CacheStrategy.Factory.compute() 返回的精确决策元组与源码路径： 🧪 OkHttp RFC 7234 CacheStrategy 状态机推演器 源码逻辑等价实现 本地 DiskLruCache 状态 已存在同 URL 的 GET 缓存 本地无缓存 (Cache Miss) 请求端 Cache-Control 指令 默认（无特殊请求指令） no-cache（强制回源校验 / FORCE_NETWORK） no-store（彻底绕过缓存） only-if-cached（断网仅用本地缓存） max-stale=3600（容忍过期 1 小时） 缓存响应头是否含 no-cache 否（允许按 max-age 强缓存） 是（Cache-Control: no-cache，每次必校验） 缓存响应携带的校验器 含 ETag: \"v2-9f8a\"（优先） 仅含 Last-Modified 无 ETag 且无 Last-Modified 响应 max-age 新鲜期120 s"
  },
  {
    "module": "模块 05 · Okio 与安全",
    "title": "5.1 Okio 零拷贝引擎：Segment 双向链表与 SegmentPool 池化",
    "url": "pages/05-okio-tls-security.html#sec-5-1",
    "text": "5.1 Okio 零拷贝引擎：Segment 双向链表与 SegmentPool 池化 OkHttp 在移动端的内存分配极少、吞吐远超传统 HttpURLConnection，其幕后英雄就是 Square 同厂打造的 Okio。传统 JDK BufferedInputStream → ByteArrayOutputStream 在跨层传递数据时，需要反复创建 byte[] 并调用 System.arraycopy() 拷贝字节，同时频繁触发 Young GC 引发 UI 掉帧。 Okio 的 Buffer 彻底抛弃了单一连续大数组，改用 固定 8192 字节（8KB）的 Segment 双向循环链表： Okio Buffer 双向循环 Segment (8KB) 链表 + SegmentPool 零拷贝架构 Source Buffer（双向循环链表：head ←→ Seg #1 ←→ Seg #2 ←→ head） Segment #1 (head · 8192 B) pos=1024 .. limit=6144 shared=false | owner=true read() 消费完 → 归还 SegmentPool Segment #2 (tail · 8192 B) pos=0"
  },
  {
    "module": "模块 05 · Okio 与安全",
    "title": "三大核心优化原语拆解",
    "url": "pages/05-okio-tls-security.html#sec-5-1-zerocopy",
    "text": "Buffer.write(source: Buffer, byteCount: Long) 指针转移：当 OkHttp 从 Socket 读入数据到 source，再交给 CacheInterceptor 或上层消费时，如果移动长度涵盖整块 Segment，Okio 直接修改链表 prev/next 指针把 Segment 从 source 摘下挂到 target，全程零数组拷贝。 Segment.split(byteCount) 写时共享：当只需要移动 Segment 中的一部分且 byteCount &gt;= 1024（SHARE_MINIMUM）时，Okio 新建一个轻量 Segment 头壳指向同一个底层 data: By"
  },
  {
    "module": "模块 05 · Okio 与安全",
    "title": "5.2 AsyncTimeout Watchdog 守护线程与精准 callTimeout",
    "url": "pages/05-okio-tls-security.html#sec-5-2",
    "text": "5.2 AsyncTimeout Watchdog 守护线程与精准 callTimeout JDK 原生 Socket.setSoTimeout() 只能管住单次 read() 阻塞，却管不住 DNS 解析卡死、多次重试累计耗时、TCP 缓慢滴流（每秒 1 字节永远不触发 readTimeout！） 以及 写阻塞。OkHttp 的 callTimeout 能做到“无论卡在 DNS、TLS、连接池还是下载 50% 处，到点必精准打断”，全靠 Okio 的 AsyncTimeout + Watchdog 守护线程。 Watchdog 单链表定时中断机制源码 kotlin okio/AsyncTimeout.kt &amp; RealCall.kt 核心机制剖析 复制 // RealCall.kt — 整个请求生命周期外层包裹一个 AsyncTimeout private val timeout = object : AsyncTimeout() { override fun timedOut() { // ⏱ 无论此刻卡在 DNS、TCP、TLS 还是 Body 读取，Watchdog 到点立刻强杀 Call！ cancel() } }.apply { timeout(client.ca"
  },
  {
    "module": "模块 05 · Okio 与安全",
    "title": "Watchdog 单链表定时中断机制源码",
    "url": "pages/05-okio-tls-security.html#sec-5-2-watchdog",
    "text": "kotlin okio/AsyncTimeout.kt &amp; RealCall.kt 核心机制剖析 复制 // RealCall.kt — 整个请求生命周期外层包裹一个 AsyncTimeout private val timeout = object : AsyncTimeout() { override fun timedOut() { // ⏱ 无论此刻卡在 DNS、TCP、TLS 还是 Body 读取，Watchdog 到点立刻强杀 Call！ cancel() } }.apply { timeout(client.callTimeoutMillis.toLong(), MILLISECONDS) } // Async"
  },
  {
    "module": "模块 05 · Okio 与安全",
    "title": "5.3 TLS 1.3 优化、CertificatePinner、HttpDNS 与 mTLS 实战",
    "url": "pages/05-okio-tls-security.html#sec-5-3",
    "text": "5.3 TLS 1.3 优化、CertificatePinner、HttpDNS 与 mTLS 实战 TLS 1.2 vs TLS 1.3 握手优化 TLS 1.3（Android 10+ 原生 Conscrypt 支持）：将完整握手从 TLS 1.2 的 2-RTT 压缩到 1-RTT，移除了 RSA 密钥交换、SHA-1、RC4、CBC 等脆弱算法，且默认开启前向保密（ECDHE）。OkHttp 4.x 的 ConnectionSpec.MODERN_TLS 已默认优先协商 TLS 1.3 与 TLS 1.2。 低版本兼容与降级风险：若需兼容老旧 Android 5.x~7.x 并启用 TLS 1.3 或更新根证书，推荐引入 org.conscrypt:conscrypt-android 并通过 Security.insertProviderAt(Conscrypt.newProvider(), 1) 接管 SSL 引擎，性能比旧系统 OpenSSL 提升 30% 以上。 生产严禁关闭明文检测：在 AndroidManifest.xml 配置 network_security_config.xml 禁止 cleartextTrafficPermitted，并仅在 Connecti"
  },
  {
    "module": "模块 05 · Okio 与安全",
    "title": "TLS 1.2 vs TLS 1.3 握手优化",
    "url": "pages/05-okio-tls-security.html#sec-5-3-tls",
    "text": "TLS 1.3（Android 10+ 原生 Conscrypt 支持）：将完整握手从 TLS 1.2 的 2-RTT 压缩到 1-RTT，移除了 RSA 密钥交换、SHA-1、RC4、CBC 等脆弱算法，且默认开启前向保密（ECDHE）。OkHttp 4.x 的 ConnectionSpec.MODERN_TLS 已默认优先协商 TLS 1.3 与 TLS 1.2。 低版本兼容与降级风险：若需兼容老旧 Android 5.x~7.x 并启用 TLS 1.3 或更新根证书，推荐引入 org.conscrypt:conscrypt-android 并通过 Security.insertProviderAt(Conscrypt.newP"
  },
  {
    "module": "模块 05 · Okio 与安全",
    "title": "CertificatePinner 证书锁定防中间人抓包（MITM）",
    "url": "pages/05-okio-tls-security.html#sec-5-3-pinner",
    "text": "即便开启了 HTTPS，攻击者仍可在测试机/越狱机上安装 Charles/Fiddler 用户根证书实施中间人抓包。通过 OkHttp 的 CertificatePinner 锁定服务端证书的 SPKI（Subject Public Key Info）SHA-256 指纹，可以在 TLS 握手完成瞬间校验公钥链，任何伪造代理证书都会立刻抛出 SSLPeerUnverifiedException： kotlin CertificatePinner 防抓包与容灾双 Pin 配置 复制 // ✅ 生产铁律：务必同时锁定“当前主证书公钥” + “备用/中间 CA 公钥”，防止证书到期轮换导致全网 App 瘫痪！ val certPinner"
  },
  {
    "module": "模块 05 · Okio 与安全",
    "title": "自定义 Dns 接入 HttpDNS 防劫持 + 慢解析降级",
    "url": "pages/05-okio-tls-security.html#sec-5-3-httpdns",
    "text": "运营商 LocalDNS 存在 域名劫持、跨网调度不准、TTL 过期卡顿、IPv6 双栈 Happy Eyeballs 延迟 等顽疾。通过实现 OkHttp 的 Dns 接口接入 HttpDNS，并严格做好 “内存缓存 + 超时快速降级 System DNS + 合法性校验”，可将首屏 DNS 耗时降至 0~5ms： kotlin 生产级 HttpDNS + 异常快速降级 Dns 实现 复制 package com.example.app.network.dns import okhttp3.Dns import java.net.InetAddress import java.net.UnknownHostException in"
  },
  {
    "module": "模块 05 · Okio 与安全",
    "title": "双向 TLS 认证（mTLS）与 okhttp-tls 配置实战",
    "url": "pages/05-okio-tls-security.html#sec-5-3-mtls",
    "text": "金融、政企与物联网场景常要求服务端同时校验客户端身份（Mutual TLS）。使用官方扩展库 com.squareup.okhttp3:okhttp-tls（HandshakeCertificates）可以免去手写几十行易错的 KeyStore / TrustManagerFactory / SSLContext 样板代码： kotlin 双向 mTLS 认证配置（客户端证书 + 私有 CA 信任锚） 复制 import okhttp3.OkHttpClient import okhttp3.tls.HandshakeCertificates import okhttp3.tls.HeldCertificate import okh"
  },
  {
    "module": "模块 06 · 调优与排障",
    "title": "6.1 线上网络故障 4 维诊断决策树",
    "url": "pages/06-perf-pitfalls.html#sec-6-1",
    "text": "6.1 线上网络故障 4 维诊断决策树 线上出现“用户反馈加载转圈 / 偶发报错 / 耗电发烫 / OOM 崩溃”时，切忌盲目调大超时或加暴力重试。按照下面 耗时飙升、连接/FD 泄漏、高并发堵死、安全与协议异常 四个维度，配合 EventListener 埋点与系统日志，3 分钟内即可精准锁定根因： OkHttp 线上网络故障 4 维排查决策树（症状 → 观测指标 → 根因与解药） 线上网络异常告警 / 用户反馈 维度 ① 超时与高延迟 查 EventListener 分段 DNS / TCP / TLS / TTFB 哪一段占比 &gt; 60%？ • DNS 慢 → 接 HttpDNS • TCP/TLS 频繁 → 查复用率 • TTFB 高 → 后端/网关慢 • H2 黑洞 → 配 pingInterval 落地止血方案 API 配 callTimeout=30s 防滴流 大文件派生 client 关 callTimeout 升级 TLS 1.3 + HTTP/2 维度 ② 泄漏与 FD/OOM 查 Logcat &amp; /proc/pid/fd 是否含 \"was leaked\" 日志？ 线程名 OkHttp Dispatcher 暴增？ • 忘关 ResponseBod"
  },
  {
    "module": "模块 06 · 调优与排障",
    "title": "6.2 生产硬核实战：精准上传/下载进度与 Token 无感刷新",
    "url": "pages/06-perf-pitfalls.html#sec-6-2",
    "text": "6.2 生产硬核实战：精准上传/下载进度与 Token 无感刷新 上传 &amp; 下载精准进度条（ForwardingSink / ForwardingSource） 在 Okio 中监听真实传输字节进度，必须使用装饰器基类 ForwardingSink（上传）与 ForwardingSource（下载）。特别注意两点生产坑：① 下载进度包装必须注册在 addNetworkInterceptor()，才能拿到未经过 BridgeInterceptor 透明解压前的真实压缩 Content-Length（防止 contentLength() == -1）；② 上传 writeTo() 在存在日志拦截器时可能被调用多次，需注意重置计数并做好回调节流（如每 100ms 或每 1% 回调一次 UI）。 kotlin 支持回调节流的 ProgressResponseBody（下载进度）与 ProgressRequestBody（上传进度） 复制 fun interface ProgressListener { fun onProgress(bytesTransferred: Long, contentLength: Long, done: Boolean) } /** 1. 下载进度：务必在"
  },
  {
    "module": "模块 06 · 调优与排障",
    "title": "上传 &amp; 下载精准进度条（ForwardingSink / ForwardingSource）",
    "url": "pages/06-perf-pitfalls.html#sec-6-2-progress",
    "text": "在 Okio 中监听真实传输字节进度，必须使用装饰器基类 ForwardingSink（上传）与 ForwardingSource（下载）。特别注意两点生产坑：① 下载进度包装必须注册在 addNetworkInterceptor()，才能拿到未经过 BridgeInterceptor 透明解压前的真实压缩 Content-Length（防止 contentLength() == -1）；② 上传 writeTo() 在存在日志拦截器时可能被调用多次，需注意重置计数并做好回调节流（如每 100ms 或每 1% 回调一次 UI）。 kotlin 支持回调节流的 ProgressResponseBody（下载进度）与 ProgressR"
  },
  {
    "module": "模块 06 · 调优与排障",
    "title": "Authenticator 并发无感刷新 Token（防重入锁 + 熔断）",
    "url": "pages/06-perf-pitfalls.html#sec-6-2-authenticator",
    "text": "当首屏并发发出 8 个接口且 AccessToken 刚好过期时，8 个接口会同时收到 401 Unauthorized 并并发冲进 Authenticator.authenticate()！如果直接各自请求刷新接口，会瞬间打爆鉴权中心且导致前面 7 次换回的新 Token 被最后一次作废。工业级写法必须做到 三道保险：① 统计 priorResponse 深度做熔断上限；② 加互斥锁串行刷新；③ 锁内做 Double-Check（对比请求携带的旧 Token 与内存最新 Token），后到线程直接复用已刷新的新 Token 重放！ kotlin 生产级并发安全 TokenAuthenticator（Double-Check + 熔"
  },
  {
    "module": "模块 06 · 调优与排障",
    "title": "6.3 线上高频踩坑 Top 18（按症状一键筛选）",
    "url": "pages/06-perf-pitfalls.html#sec-6-3",
    "text": "6.3 线上高频踩坑 Top 18（按症状一键筛选） 以下 18 条踩坑案例全部源自亿级 DAU Android 应用真实线上故障复盘。点击下方症状分类标签可快速筛选对应排障条目： 全部 Top 18 连接与内存泄漏 超时与重试 并发与弱网性能 缓存与协议 崩溃与拦截器陷阱 #01 · ResponseBody.string() 二次读取崩溃 &amp; 大文件瞬间 OOM崩溃 / OOM 根因：string() 会把整个流一次性读入 String 并在内部 use 关闭底层 BufferedSource，二次读取必抛 IllegalStateException(\"closed\")；且对大于 10MB 的响应体调用 string()/bytes() 会直接撑爆堆内存。 正解：小 JSON 只读一次存局部变量；大文件必须用 body.source() 流式拷贝到磁盘 file.sink()。 #02 · 忘记关闭 Response / ResponseBody 导致连接池枯竭与 FD 泄漏严重泄漏 根因：仅读取了 response.code（例如 404/500 或 HEAD 之外的空判场景）就提前 return，底层 Socket 引用一直挂在 RealConnection.call"
  },
  {
    "module": "模块 06 · 调优与排障",
    "title": "6.4 20 个核心源码类断点索引表（OkHttp 4.12.x &amp; Okio 3.x）",
    "url": "pages/06-perf-pitfalls.html#sec-6-4",
    "text": "6.4 20 个核心源码类断点索引表（OkHttp 4.12.x &amp; Okio 3.x） 在 Android Studio 中 Debug 排查网络疑难杂症时，直接按下面 20 个精准类与方法下条件断点，可直达真相： # 核心类（包路径精简） 推荐断点方法 源码核心职责与排查价值 01okhttp3.OkHttpClientnewBuilder() / newCall()核验全局单例是否被多次构造、核心池是否正确共享。 02okhttp3.Dispatcherenqueue() / promoteAndExecute()排查请求是否在 readyAsyncCalls 排队卡死与单域并发数。 03okhttp3.internal.connection.RealCallgetResponseWithInterceptorChain()查看完整拦截器装配顺序及 AsyncTimeout 超时启动点。 04okhttp3.internal.http.RealInterceptorChainproceed()跟踪每一层拦截器的 Request 变更与 4 道契约断言校验。 05okhttp3.internal.http.RetryAndFollowUpInterceptorrecove"
  },
  {
    "module": "模块 06 · 调优与排障",
    "title": "6.5 架构师级高频深度 QA（面试 &amp; 评审直击）",
    "url": "pages/06-perf-pitfalls.html#sec-6-5",
    "text": "6.5 架构师级高频深度 QA（面试 &amp; 评审直击） Q1：OkHttp 的 Dispatcher 线程池为什么把核心线程数设为 0、最大线程数设为 Integer.MAX_VALUE？不会 OOM 吗？ 不会。原因在于 并发闸门不在线程池，而在外层 Dispatcher 的 maxRequests = 64。只有当 runningAsyncCalls.size &lt; maxRequests 且满足单域限制时，AsyncCall 才会被提交给线程池，因此同一时刻活跃线程上限天然被封顶在 64 左右。使用 corePoolSize = 0 + keepAlive = 60s + SynchronousQueue 的组合，换来了两大优势：① 通过流控的任务无需在线程池内部队列二次排队，零延迟即时执行；② App 进入静默后台 60 秒后，所有网络工作线程自动销毁，零常驻内存占用。 Q2：既然有了 HTTP/2 多路复用，为什么同一域名依然可能出现请求卡顿？如何彻底优化？ 主要存在三类瓶颈：① 上层 Dispatcher.maxRequestsPerHost 默认只有 5，导致单连接虽然能跑 100 流，但上层只放行 5 个；② TCP 层队头阻塞（Head-of-Line B"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#01 · ResponseBody.string() 二次读取崩溃 &amp; 大文件瞬间 OOM",
    "url": "pages/06-perf-pitfalls.html#pf-1",
    "text": "根因：string() 会把整个流一次性读入 String 并在内部 use 关闭底层 BufferedSource，二次读取必抛 IllegalStateException(\"closed\")；且对大于 10MB 的响应体调用 string()/bytes() 会直接撑爆堆内存。 正解：小 JSON 只读一次存局部变量；大文件必须用 body.source() 流式拷贝到磁盘 file.sink()。"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#02 · 忘记关闭 Response / ResponseBody 导致连接池枯竭与 FD 泄漏",
    "url": "pages/06-perf-pitfalls.html#pf-2",
    "text": "根因：仅读取了 response.code（例如 404/500 或 HEAD 之外的空判场景）就提前 return，底层 Socket 引用一直挂在 RealConnection.calls 无法归还池，直到 GC 触发弱引用告警并强杀连接。 ❌ 错误写法：非 200 直接 return 漏关流val resp = client.newCall(req).execute() if (!resp.isSuccessful) return null // 泄漏! return resp.body?.string()"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#03 · 每次请求或每个页面 OkHttpClient() 引发线程/FD 爆炸",
    "url": "pages/06-perf-pitfalls.html#pf-3",
    "text": "根因：每个独立实例自带专属 Dispatcher 线程池 + RealConnectionPool + TaskRunner 守护线程，既导致连接复用率归零、耗时翻倍，又会突破进程 FD 与线程上限触发 pthread_create failed。 正解：全 App 严格共享一个单例 OkHttpClient，需要差异化超时/拦截器时调用 baseClient.newBuilder() 浅拷贝共享核心池。"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#04 · 拦截器吞掉 IOException 或返回无 Body 的 Response",
    "url": "pages/06-perf-pitfalls.html#pf-4",
    "text": "根因：自定义拦截器捕获 IOException 后随便构造一个缺少 .body(...) 的 Response 返回，会直接触发 RealInterceptorChain 源码断言 check(response.body != null) 崩溃；且拦截器抛出非 IOException 的 RuntimeException 会逃逸 Callback.onFailure() 直接导致 OkHttp 后台线程崩溃（App 闪退）！ 正解：拦截器内合成降级响应必须附带 \"\".toResponseBody(null)；捕获异常需转为 IOException 抛出以走正常 onFailure 链路。"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#05 · callTimeout vs readTimeout 误区（慢滴流卡死 / 大文件误杀）",
    "url": "pages/06-perf-pitfalls.html#pf-5",
    "text": "根因：仅设 readTimeout=10s 却不设 callTimeout，遇弱网慢滴流或 3 次重试叠加可能卡死 60 秒；反之在全局单例设了 callTimeout=15s 又拿去下载 100MB APK，必在第 15 秒被 Watchdog 强杀报 Canceled。 正解：普通 API 设 callTimeout = 30s；大文件上传/下载通过 baseClient.newBuilder().callTimeout(0, MILLISECONDS).build() 关闭整体硬超时。"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#06 · 默认 maxRequestsPerHost = 5 堵死首页高并发图片/API 加载",
    "url": "pages/06-perf-pitfalls.html#pf-6",
    "text": "根因：哪怕服务端已全量升级 HTTP/2（单连接支持 100 并发流），OkHttp 上层 Dispatcher 默认 maxRequestsPerHost = 5 依然会把第 6 个之后的同域请求硬生生堵在 readyAsyncCalls 队列里！ 正解：HTTP/2 主域名调高至 12 ~ 16，并将图片 CDN、埋点上报与核心业务 API 拆分独立 Host。"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#07 · 透明 Gzip 解压导致 response.body.contentLength() == -1",
    "url": "pages/06-perf-pitfalls.html#pf-7",
    "text": "根因：BridgeInterceptor 透明解压 Gzip 时会主动移除 Content-Length 头（压缩前长度不等于解压后字节数），导致在应用层算下载进度出现 bytes / -1 负数或 NaN。 正解：下载进度拦截器必须挂在 addNetworkInterceptor()，或针对大二进制文件在请求头显式声明 Accept-Encoding: identity 告知服务端无需二次 Gzip 压缩。"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#08 · 手动注入 Accept-Encoding: gzip 反而拿到压缩乱码",
    "url": "pages/06-perf-pitfalls.html#pf-8",
    "text": "根因：一旦调用方自己塞了 Accept-Encoding 头，BridgeInterceptor 会判定业务方要自研解压，直接将 transparentGzip 置为 false，把原始 Gzip 二进制字节扔给 Gson 导致 MalformedJsonException。 正解：永远不要手动添加 Accept-Encoding: gzip，完全交给 OkHttp 自动协商与透明解压。"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#09 · 自定义日志/验签拦截器直接消费 body.string() 导致下游读空崩溃",
    "url": "pages/06-perf-pitfalls.html#pf-9",
    "text": "根因：拦截器直接调用 response.body?.string() 打印日志后原样 return response，下游 Retrofit Converter 再读取时流已被耗尽并关闭。 正解：只读预览请调用 response.peekBody(1024L * 1024L).string()（自带克隆缓冲与 1MB OOM 保护阈值）。"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#10 · 使用单例 .eventListener(obj) 导致多线程耗时指标严重串包",
    "url": "pages/06-perf-pitfalls.html#pf-10",
    "text": "根因：通过 .eventListener(singleton) 注册的监听器被所有并发请求共用，成员字段 dnsStartNs 等互相覆盖，算出负数耗时或几十秒的假指标。 正解：一律使用 .eventListenerFactory { call -&gt; MetricsEventListener() } 按请求隔离实例。"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#11 · Authenticator 未加并发锁与熔断计数引发 401 刷新风暴",
    "url": "pages/06-perf-pitfalls.html#pf-11",
    "text": "根因：并发多请求同时 401 触发 N 次刷新接口，互相顶掉新 Token；更糟的是当服务端 bug 恒返回 401 时，没有 responseCount(response) &gt;= 2 熔断会狂刷到 MAX_FOLLOW_UPS = 20 次才报错！ 正解：参照 6.2 节模板，加 synchronized + Double-Check + priorResponse 次数熔断，且刷新接口使用独立无 Authenticator 的 Client。"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#12 · 流式 RequestBody 未重写 isOneShot() = true 导致重试上传空包",
    "url": "pages/06-perf-pitfalls.html#pf-12",
    "text": "根因：包装了 InputStream 的自定义上传 RequestBody 若未重写 isOneShot()（默认 false），在网络抖动或 401 重试时 OkHttp 会二次调用 writeTo()，但此时 InputStream 已在末尾，导致重试发出 0 字节残缺请求！ 正解：不可重复读取的流式请求体必须重写 override fun isOneShot(): Boolean = true，或改用可重开 File.asRequestBody()。"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#13 · 在网络拦截器中修改 Host/Port 或写重试循环触发 IllegalStateException",
    "url": "pages/06-perf-pitfalls.html#pf-13",
    "text": "根因：进入网络拦截器前底层 Socket 已按原 Host/Port 建连完毕，RealInterceptorChain.proceed() 强校验 sameHostAndPort() 与 calls == 1，违规直接抛异常。 正解：动态切换域名（如多环境切服/容灾切主备域）和自定义业务重试逻辑，必须放在 应用拦截器（addInterceptor）。"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#14 · 协程取消时未联动 call.cancel() 导致后台继续白跑流量",
    "url": "pages/06-perf-pitfalls.html#pf-14",
    "text": "根因：在 withContext(Dispatchers.IO) { client.newCall(req).execute() } 中直接同步阻塞调用，用户切走页面取消协程时，Thread.interrupt() 无法打断普通阻塞 Socket 读取，请求会一直跑到超时白白占坑。 正解：用 Retrofit 原生 suspend 或 1.3 节的 suspendCancellableCoroutine + invokeOnCancellation { call.cancel() }。"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#15 · 多个 OkHttpClient 指向同一 Cache 目录致 DiskLruCache 损坏",
    "url": "pages/06-perf-pitfalls.html#pf-15",
    "text": "根因：两个独立构造的 Cache(sameDir, size) 实例并发写同一份 journal 文件，引发锁失效、缓存击穿与磁盘 IO 报错。 正解：严格单例共享 Cache（通过 baseClient.newBuilder() 自动共享）；多进程场景需按进程名隔离缓存子目录。"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#16 · 将 URL 域名硬替换为 IP 接入 HttpDNS 引发 HTTPS 证书校验失败",
    "url": "pages/06-perf-pitfalls.html#pf-16",
    "text": "根因：手动改写 URL 为 https://1.2.3.4/api 并加 Host 头会丢失 TLS SNI 字段，CDN 边缘节点无法匹配对应域名的多租户证书，触发 SSLPeerUnverifiedException 且破坏 Cookie 域策略。 正解：永远通过实现 OkHttp 原生 Dns 接口接入 HttpDNS，保留完整域名与 SNI。"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#17 · HttpLoggingInterceptor.Level.BODY 泄漏进 Release 引发 OOM 与安全合规事故",
    "url": "pages/06-perf-pitfalls.html#pf-17",
    "text": "根因：Level.BODY 会将整个请求体与响应体完整缓存在内存 Buffer 中转为字符串打印，一旦遇到大文件上传下载立刻 OOM，且在系统 Logcat 裸奔打印用户 Token/隐私数据。 正解：Release 构建必须彻底移除日志拦截器（或降级为 Level.NONE），Debug 包也应对二进制流/文件接口跳过 BODY 打印并对 Authorization 脱敏（redactHeader）。"
  },
  {
    "module": "模块 06 · 高频踩坑",
    "title": "#18 · HTTP/2 长连接未配置 pingInterval 遭遇运营商 NAT 静默断连黑洞",
    "url": "pages/06-perf-pitfalls.html#pf-18",
    "text": "根因：4G/5G 运营商网关常在连接空闲 60~90 秒后静默回收 NAT 映射而不发 FIN/RST，客户端复用到该 HTTP/2 连接发出的 HEADERS 帧石沉大海，只能死等 readTimeout 超时。 正解：为长连接高频业务设置 .pingInterval(30, TimeUnit.SECONDS)，由 Http2Connection 定期发 8 字节 PING 帧保活与快速探活重建。"
  }
];
