/* ==========================================================================
   OkHttp 4.x Technical Handbook — Interactive Simulators (Zero CDN)
   1. Dispatcher & RealConnectionPool Concurrency Simulator (Module 03)
   2. RFC 7234 CacheStrategy.Factory.compute() Decision Simulator (Module 04)
   ========================================================================== */
(function () {
  "use strict";

  // ------------------------------------------------------------------------
  // 1. Dispatcher & RealConnectionPool Concurrency Simulator (Module 03)
  // ------------------------------------------------------------------------
  function initPoolSimulator() {
    var root = document.getElementById("ok-pool-sim");
    if (!root) return;

    var elTotalReq = document.getElementById("sim-total-req");
    var elHosts = document.getElementById("sim-hosts");
    var elMaxReq = document.getElementById("sim-max-req");
    var elMaxHost = document.getElementById("sim-max-host");
    var elProtocol = document.getElementById("sim-protocol");
    var elMaxIdle = document.getElementById("sim-max-idle");
    var elRtt = document.getElementById("sim-rtt");

    var valTotalReq = document.getElementById("val-total-req");
    var valMaxReq = document.getElementById("val-max-req");
    var valMaxHost = document.getElementById("val-max-host");
    var valMaxIdle = document.getElementById("val-max-idle");
    var valRtt = document.getElementById("val-rtt");

    var outRunning = document.getElementById("out-running");
    var outRunningSub = document.getElementById("out-running-sub");
    var outQueued = document.getElementById("out-queued");
    var outSockets = document.getElementById("out-sockets");
    var outSocketsSub = document.getElementById("out-sockets-sub");
    var outEvicted = document.getElementById("out-evicted");
    var outTotalTime = document.getElementById("out-total-time");
    var outWaves = document.getElementById("out-waves");
    var outBottleneck = document.getElementById("out-bottleneck");

    var barRunning = document.getElementById("bar-running");
    var barQueued = document.getElementById("bar-queued");
    var barLegendRun = document.getElementById("bar-legend-run");
    var barLegendQueue = document.getElementById("bar-legend-queue");

    function update() {
      var totalReq = parseInt(elTotalReq.value, 10);
      var hosts = parseInt(elHosts.value, 10);
      var maxReq = parseInt(elMaxReq.value, 10);
      var maxPerHost = parseInt(elMaxHost.value, 10);
      var protocol = elProtocol.value;
      var maxIdle = parseInt(elMaxIdle.value, 10);
      var rtt = parseInt(elRtt.value, 10);

      valTotalReq.textContent = totalReq + " 个";
      valMaxReq.textContent = String(maxReq);
      valMaxHost.textContent = String(maxPerHost);
      valMaxIdle.textContent = String(maxIdle);
      valRtt.textContent = rtt + " ms";

      // Distribute requests evenly across hosts
      var basePerHost = Math.floor(totalReq / hosts);
      var remainder = totalReq % hosts;
      var running = 0;
      var activeHosts = 0;
      var perHostRunning = [];

      for (var i = 0; i < hosts; i++) {
        var reqForHost = basePerHost + (i < remainder ? 1 : 0);
        if (reqForHost > 0) activeHosts++;
        var allowedHost = Math.min(reqForHost, maxPerHost);
        var slotLeft = Math.max(0, maxReq - running);
        var actualRun = Math.min(allowedHost, slotLeft);
        running += actualRun;
        perHostRunning.push(actualRun);
      }

      var queued = Math.max(0, totalReq - running);

      // Compute peak physical TCP sockets required
      var peakSockets = 0;
      if (protocol === "h2") {
        // HTTP/2 multiplexes up to 100 streams per TCP connection per host
        for (var j = 0; j < perHostRunning.length; j++) {
          if (perHostRunning[j] > 0) {
            peakSockets += Math.ceil(perHostRunning[j] / 100);
          }
        }
      } else {
        // HTTP/1.1 Keep-Alive: 1 concurrent request requires 1 physical TCP socket
        peakSockets = running;
      }

      // After burst completes, idle connections exceeding maxIdleConnections are evicted immediately
      var evicted = Math.max(0, peakSockets - maxIdle);

      // Estimate waves and total completion time
      var maxHostReq = basePerHost + (remainder > 0 ? 1 : 0);
      var wavesByHost = Math.ceil(maxHostReq / maxPerHost);
      var wavesByGlobal = Math.ceil(totalReq / maxReq);
      var waves = Math.max(1, wavesByHost, wavesByGlobal);
      // Cold-start handshake penalty estimate: H2 builds 1 TCP+TLS per host; H1.1 builds many sockets in parallel
      var totalTime = waves * rtt;

      outRunning.textContent = String(running);
      outQueued.textContent = String(queued);
      outSockets.textContent = String(peakSockets);
      outEvicted.textContent = String(evicted);
      outTotalTime.textContent = totalTime + " ms";
      outWaves.textContent = "预计经历 " + waves + " 轮波次完成";

      var hitGlobal = running >= maxReq && queued > 0;
      var hitHost = !hitGlobal && queued > 0;
      if (hitGlobal) {
        outRunningSub.textContent = "触及全局 maxRequests=" + maxReq;
      } else if (hitHost) {
        outRunningSub.textContent = "触及单域 maxRequestsPerHost=" + maxPerHost;
      } else {
        outRunningSub.textContent = "全部瞬时放行，零排队";
      }

      outSocketsSub.textContent = protocol === "h2"
        ? "HTTP/2 多路复用（每 Host 仅 1 条 TCP）"
        : "HTTP/1.1 并发占用 " + peakSockets + " 条独立 TCP";

      var runPct = totalReq > 0 ? Math.round((running / totalReq) * 100) : 0;
      var queuePct = 100 - runPct;
      barRunning.style.width = runPct + "%";
      barQueued.style.width = queuePct + "%";
      barLegendRun.textContent = "运行中: " + running + " (" + runPct + "%)";
      barLegendQueue.textContent = "队列等待: " + queued + " (" + queuePct + "%)";

      // Bottleneck diagnosis message
      var notes = [];
      if (protocol === "h2" && queued > 0 && hitHost) {
        notes.push("⚠️ 典型 HTTP/2 假卡顿：底层仅需 " + peakSockets + " 条 TCP 就能承载上百并发流，但上层 Dispatcher.maxRequestsPerHost=" + maxPerHost + " 拦截了 " + queued + " 个请求在 readyAsyncCalls 排队！建议上调 maxRequestsPerHost 至 12~16。");
      } else if (protocol === "http11" && evicted > 0) {
        notes.push("⚠️ HTTP/1.1 连接抖动：峰值创建了 " + peakSockets + " 条物理 TCP/TLS，但请求结束后池仅保留 " + maxIdle + " 条，其余 " + evicted + " 条会被 cleanup() 立即关闭，下一波突发将重新握手！建议升级 HTTP/2 或适度增大 maxIdleConnections。");
      } else if (hitGlobal) {
        notes.push("⚠️ 触及全局总并发上限 maxRequests=" + maxReq + "，后续 " + queued + " 个请求进入 readyAsyncCalls 排队，防止移动设备线程/带宽雪崩。");
      } else {
        notes.push("✅ 当前配置健康：所有 " + totalReq + " 个并发请求在单轮内立即放行，峰值仅需 " + peakSockets + " 条物理连接，空闲回落后无冗余连接淘汰。");
      }
      outBottleneck.textContent = notes.join(" ");
    }

    [elTotalReq, elHosts, elMaxReq, elMaxHost, elProtocol, elMaxIdle, elRtt].forEach(function (el) {
      el.addEventListener("input", update);
      el.addEventListener("change", update);
    });
    update();
  }

  // ------------------------------------------------------------------------
  // 2. RFC 7234 CacheStrategy.Factory.compute() Decision Simulator (Module 04)
  // ------------------------------------------------------------------------
  function initCacheSimulator() {
    var root = document.getElementById("ok-cache-sim");
    if (!root) return;

    var elHasCache = document.getElementById("cs-has-cache");
    var elReqCc = document.getElementById("cs-req-cc");
    var elRespNoCache = document.getElementById("cs-resp-nocache");
    var elValidator = document.getElementById("cs-validator");
    var elMaxAge = document.getElementById("cs-resp-maxage");
    var elAge = document.getElementById("cs-cache-age");

    var valMaxAge = document.getElementById("val-cs-maxage");
    var valAge = document.getElementById("val-cs-age");

    var outVerdict = document.getElementById("cs-out-verdict");
    var outCost = document.getElementById("cs-out-cost");
    var outNetReq = document.getElementById("cs-out-netreq");
    var outCacheResp = document.getElementById("cs-out-cacheresp");
    var outHeaders = document.getElementById("cs-out-headers");
    var outTrace = document.getElementById("cs-out-trace");

    function update() {
      var hasCache = elHasCache.value === "yes";
      var reqCc = elReqCc.value;
      var respNoCache = elRespNoCache.value === "yes";
      var validator = elValidator.value;
      var maxAge = parseInt(elMaxAge.value, 10);
      var age = parseInt(elAge.value, 10);

      valMaxAge.textContent = maxAge + " s";
      valAge.textContent = age + " s";

      var verdict = "";
      var cost = "";
      var netReq = "null";
      var cacheResp = "null";
      var addedHdr = "无";
      var trace = "";

      // Step 1: No local cache candidate
      if (!hasCache) {
        if (reqCc === "only-if-cached") {
          verdict = "504 Unsatisfiable Request";
          cost = "离线无缓存 · OkHttp 本地合成 504";
          netReq = "null";
          cacheResp = "null";
          trace = "1) cache.get(req) 返回 null → 候选策略为 (request, null)；\n2) compute() 发现 request.cacheControl.onlyIfCached == true，抹去 networkRequest 变为 (null, null)；\n3) CacheInterceptor 直接合成 504 响应返回，不触碰网络。";
        } else {
          verdict = "200 OK (Cache Miss 全量回源)";
          cost = "完整网络传输 · 回包后写入 DiskLruCache";
          netReq = "Original Request";
          cacheResp = "null";
          trace = "1) cache.get(req) 返回 null → CacheStrategy(request, null)；\n2) 放行至 ConnectInterceptor 建连请求服务端；\n3) 若响应满足 isCacheable()，通过 cacheWritingResponse 边读边落盘 .0/.1 文件。";
        }
      } else if (reqCc === "no-store") {
        verdict = "200 OK (强制绕过缓存)";
        cost = "完整网络传输 · 不读写磁盘";
        netReq = "Original Request";
        cacheResp = "null";
        trace = "1) 请求携带 Cache-Control: no-store，禁止使用或存储任何缓存；\n2) 直接返回 CacheStrategy(request, null) 全量回源，且响应不会写入 DiskLruCache。";
      } else {
        // Has cache candidate
        var reqNoCache = (reqCc === "no-cache");
        var maxStale = (reqCc === "max-stale-3600") ? 3600 : 0;
        var isFresh = !reqNoCache && !respNoCache && (age < maxAge + maxStale);

        if (isFresh) {
          verdict = (age >= maxAge && maxStale > 0)
            ? "200 OK (容忍过期 max-stale 命中)"
            : "200 OK (强缓存短路命中)";
          cost = "0 字节网络开销 · 0 RTT · ~1ms 本地读盘";
          netReq = "null";
          cacheResp = "CachedResponse";
          trace = "1) 命中本地 GET 缓存，双方均无 no-cache 指令；\n2) 校验新鲜度：age (" + age + "s) < freshLifetime (" + maxAge + "s) + maxStale (" + maxStale + "s) 成立！\n3) 返回 CacheStrategy(null, cacheResponse)，CacheInterceptor 直接短路返回，跳过 ConnectInterceptor 与所有网络拦截器。";
        } else if (reqCc === "only-if-cached") {
          verdict = "504 Unsatisfiable Request";
          cost = "缓存已过期且禁止走网 · 合成 504";
          netReq = "null";
          cacheResp = "null";
          trace = "1) 本地虽有缓存，但 age (" + age + "s) >= max-age (" + maxAge + "s) 或含 no-cache 需回源校验；\n2) 因请求指定了 only-if-cached（且未带足够 max-stale），compute() 强制剥离 networkRequest → (null, null)；\n3) 返回 504 Unsatisfiable Request（离线降级务必配合 max-stale 使用！）。";
        } else {
          // Need conditional revalidation or full fetch
          if (validator === "etag") {
            verdict = "304 Not Modified / 200 OK (ETag 协商)";
            cost = "仅传头部校验 · 若 304 复用本地 .1 响应体";
            netReq = "Conditional Request";
            cacheResp = "CachedResponse";
            addedHdr = 'If-None-Match: "v2-9f8a"';
            trace = "1) 缓存已过期或要求 no-cache 校验；\n2) 检测到缓存响应携带强校验器 ETag，computeCandidate() 自动注入 If-None-Match 请求头；\n3) 返回 CacheStrategy(condReq, cacheResponse)：若服务端返回 304，合并新头+旧 Body 并仅刷新 .0 元数据；若返回 200 则全量更新。";
          } else if (validator === "lastmod") {
            verdict = "304 Not Modified / 200 OK (时间协商)";
            cost = "仅传头部校验 · 若 304 复用本地 .1 响应体";
            netReq = "Conditional Request";
            cacheResp = "CachedResponse";
            addedHdr = "If-Modified-Since: <Last-Modified>";
            trace = "1) 缓存已过期或要求 no-cache 校验，且无 ETag；\n2) 降级使用 Last-Modified，computeCandidate() 自动注入 If-Modified-Since 请求头；\n3) 返回 CacheStrategy(condReq, cacheResponse) 走协商缓存。";
          } else {
            verdict = "200 OK (无校验器 · 丢弃旧缓存回源)";
            cost = "完整网络传输 · 无法触发 304";
            netReq = "Original Request";
            cacheResp = "null";
            trace = "1) 本地缓存已过期（age=" + age + "s >= max-age=" + maxAge + "s）或含 no-cache；\n2) 检查 ETag / Last-Modified 均不存在，无法构造条件请求；\n3) 丢弃旧缓存，返回 CacheStrategy(request, null) 发起全量回源请求。";
          }
        }
      }

      outVerdict.textContent = verdict;
      outCost.textContent = cost;
      outNetReq.textContent = netReq;
      outCacheResp.textContent = cacheResp;
      outHeaders.textContent = addedHdr;
      outTrace.innerHTML = trace.replace(/\n/g, "<br>");
    }

    [elHasCache, elReqCc, elRespNoCache, elValidator, elMaxAge, elAge].forEach(function (el) {
      el.addEventListener("input", update);
      el.addEventListener("change", update);
    });
    update();
  }

  initPoolSimulator();
  initCacheSimulator();
})();
