# OkHttp 4.x 权威指南：源码架构、协议内核与性能调优

> 以 OkHttp 4.12.x + Okio 3.x 生产级源码为基准，按 3 篇 10 章 体系全面拆解单例架构、Dispatcher 并发流控、七层洋葱责任链、RealConnectionPool 泄漏自检、HTTP/2 帧分片多路复用、RFC 7234 缓存状态机、Okio 零拷贝与看门狗、TLS 1.3 安全实战与线上 Top 18 排障宝典。

## 在线阅读与本地打开

- **GitHub Pages 在线电子书**：👉 **https://sangxb.github.io/Android-OkHttp-Manual/**
- **本地离线阅读**：克隆仓库后直接双击根目录下的 `index.html`，零外部 CDN 依赖，可离线完整阅读全书 10 章，支持进度记忆、字号调节与 `⌘K` 全书搜索。

## 全书分篇目录（共 3 篇 · 10 章）

### 第一篇：核心架构、调度器与拦截器责任链

| 章 | 标题 | 定位 | 核心关键词 |
| :---: | :--- | :---: | :--- |
| **01** | [第 1 章：OkHttp 4.x 核心架构、单例铁律与 EventListener 全链路监控](./pages/01-architecture-eventlistener.html) | 基础必读 | 单例共享池, newBuilder() 派生, 协程 Call.await(), EventListener 埋点 |
| **02** | [第 2 章：Dispatcher 并发调度引擎与双阈值流控源码深潜](./pages/02-dispatcher-concurrency.html) | 并发核心 | 三大队列模型, 64/5 双阈值流控, 锁外派发防死锁, 高并发调优 |
| **03** | [第 3 章：RealInterceptorChain 洋葱责任链与五大内置拦截器全景](./pages/03-interceptor-chain-builtin.html) | 架构脊梁 | 七层洋葱模型, 4 道契约防线, 应用 vs 网络拦截器, 动态单请求超时 |
### 第二篇：连接池、HTTP/2、缓存与 Okio 零拷贝内核

| 章 | 标题 | 定位 | 核心关键词 |
| :---: | :--- | :---: | :--- |
| **04** | [第 4 章：RetryAndFollowUp 容灾重试、Bridge 协议补全与 CallServer 编解码](./pages/04-retry-bridge-callserver.html) | 协议深潜 | 20 次追问状态机, 透明 Gzip 陷阱, 100-Continue, Http1ExchangeCodec |
| **05** | [第 5 章：ExchangeFinder 五级寻址与 RealConnectionPool 泄漏检测内核](./pages/05-connection-pool-finder.html) | 内核必读 | 五级寻址漏斗, RouteDatabase 黑名单, CallReference 泄漏自检, 并发连接池模拟器 |
| **06** | [第 6 章：HTTP/1.1 Keep-Alive 与 HTTP/2 帧分片多路复用引擎](./pages/06-http2-multiplexing.html) | 协议内核 | ALPN 协议协商, 9 字节二进制帧, HPACK 压缩, 双层滑动窗口 & PING |
| **07** | [第 7 章：RFC 7234 HTTP 缓存协议、CacheInterceptor 状态机与 DiskLruCache](./pages/07-http-cache-disklru.html) | 缓存内核 | RFC 7234 协议, CacheStrategy 状态机, .0/.1 双文件存储, 缓存决策模拟器 |
| **08** | [第 8 章：Okio 8KB Segment 零拷贝引擎与 AsyncTimeout 看门狗源码](./pages/08-okio-zerocopy-timeout.html) | 底层 IO | 8KB Segment 链表, 无锁 SegmentPool, AsyncTimeout Watchdog, 4 大超时配比 |
### 第三篇：网络安全、弱网调优与线上排障宝典

| 章 | 标题 | 定位 | 核心关键词 |
| :---: | :--- | :---: | :--- |
| **09** | [第 9 章：TLS 1.3 安全实战、HttpDNS 防劫持、无感刷 Token 与进度条](./pages/09-tls-httpdns-auth-progress.html) | 工程实战 | TLS 1.3 & 双 Pin, HttpDNS + SNI, mTLS 双向认证, 无感刷 Token & 进度条 |
| **10** | [第 10 章：弱网排障决策树、Top 18 线上踩坑与 20 类源码索引](./pages/10-perf-pitfalls-appendix.html) | 排障宝典 | 4 维诊断决策树, Top 18 高频踩坑, 20 类断点索引, 8 题架构师 QA |
