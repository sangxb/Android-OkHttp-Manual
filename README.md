# OkHttp 4.x 详解：源码架构、协议内核与网络性能优化专家手册

> 基于 OkHttp 4.12.x（原生 Kotlin 源码） 与 Okio 3.x，按 20% 生产工程规范 + 80% 核心内核源码与弱网排障 深度剖析：从单例 Client 与全链路 EventListener 埋点，到 Dispatcher 双阈值流控、五大内置拦截器洋葱责任链、RealConnectionPool 连接复用与弱引用泄漏检测、HTTP/2 多路复用帧分片、RFC 7234 缓存状态机、Okio 零拷贝分段链表与线上 Top 18 高频踩坑实战。

## 在线阅读与本地打开

- **GitHub Pages 在线阅读**：👉 **https://sangxb.github.io/Android-OkHttp-Manual/**
- **本地离线阅读**：克隆仓库后直接双击根目录下的 `index.html`，零外部 CDN 依赖，可离线完整浏览全部 6 个独立模块并使用跨页搜索与交互工具。

## 模块目录索引

| 编号 | 模块名称 | 权重 | 核心关键词 |
| :---: | :--- | :---: | :--- |
| **01** | [模块一：OkHttp 4.x 核心架构、工程规范与 EventListener 埋点](./pages/01-basics-client.html) | 核心规范与观测 · ~20% | OkHttpClient 单例, newBuilder() 共享池, EventListener 埋点, Retrofit 边界 |
| **02** | [模块二：Dispatcher 并发调度与五大内置拦截器责任链](./pages/02-dispatcher-interceptors.html) | 并发调度与源码核心 · ~20% | Dispatcher 双阈值, RealInterceptorChain, 5 大内置拦截器, 应用 vs 网络拦截器 |
| **03** | [模块三：RealConnectionPool 连接复用池与 HTTP/2 多路复用源码](./pages/03-connection-pool-http2.html) | 连接管理与协议内核 · ~18% | ExchangeFinder, RealConnectionPool, CallReference 泄漏检测, HTTP/2 多路复用 |
| **04** | [模块四：HTTP 缓存协议与 CacheInterceptor 决策状态机源码](./pages/04-cache-strategy.html) | RFC 7234 与磁盘引擎 · ~14% | RFC 7234, CacheStrategy 状态机, DiskLruCache 双文件, 弱网 max-stale |
| **05** | [模块五：Okio 零拷贝引擎、AsyncTimeout 看门狗与网络安全实战](./pages/05-okio-tls-security.html) | 零拷贝与安全加固 · ~14% | Okio Segment 零拷贝, SegmentPool, AsyncTimeout Watchdog, HttpDNS / mTLS |
| **06** | [模块六：弱网性能调优、线上 Top 18 踩坑与源码断点宝典](./pages/06-perf-pitfalls.html) | 弱网治理与 Top 18 踩坑 · ~14% | 4 维诊断决策树, Token 无感刷新, Top 18 高频踩坑, 20 类断点 & QA |
