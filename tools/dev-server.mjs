/**
 * 《废土要塞》零依赖本地离线试玩 HTTP 服务器。
 * 原因：替代不稳定的 npx serve，无需联网下载任何第三方包即可直接通过 startGame.bat 启动，
 *       自动补全 ES Module(.js/.mjs) 与三维模型(.glb/.bin) 正确 MIME 类型，并在端口冲突时顺延端口。
 * 用法：node tools/dev-server.mjs [--open] [--port 4188]
 */
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const projectRootDirectory = path.resolve(fileURLToPath(new URL('../', import.meta.url)));

const MIME_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.bin': 'application/octet-stream',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
});

/**
 * 解析命令行参数。
 * @param {string[]} rawArguments - process.argv.slice(2)。
 * @returns {{ preferredPort: number, shouldOpenBrowser: boolean }}
 */
function parseCliOptions(rawArguments) {
  let preferredPort = Number.parseInt(process.env.PORT ?? '4188', 10) || 4188;
  let shouldOpenBrowser = false;

  for (let index = 0; index < rawArguments.length; index += 1) {
    const token = rawArguments[index];
    if (token === '--open') {
      shouldOpenBrowser = true;
    } else if (token === '--port' && rawArguments[index + 1]) {
      const parsed = Number.parseInt(rawArguments[index + 1], 10);
      if (Number.isFinite(parsed) && parsed > 0 && parsed < 65536) {
        preferredPort = parsed;
      }
      index += 1;
    }
  }
  return { preferredPort, shouldOpenBrowser };
}

/**
 * 将请求 URL 安全映射到工程根目录内的文件路径，阻止越界目录穿越。
 * @param {string} requestUrl - HTTP 请求路径。
 * @returns {string | null} 安全绝对路径或 null。
 */
function resolveSafeFilePath(requestUrl) {
  const cleanUrlPath = decodeURIComponent(requestUrl.split('?')[0]);
  const relativePath = cleanUrlPath === '/' ? 'index.html' : cleanUrlPath.replace(/^\/+/, '');
  const resolvedPath = path.resolve(projectRootDirectory, relativePath);
  if (
    resolvedPath !== projectRootDirectory &&
    !resolvedPath.startsWith(`${projectRootDirectory}${path.sep}`)
  ) {
    return null;
  }
  return resolvedPath;
}

/**
 * 响应单个静态文件请求。
 * @param {http.IncomingMessage} request - 请求对象。
 * @param {http.ServerResponse} response - 响应对象。
 * @returns {Promise<void>}
 */
async function handleHttpRequest(request, response) {
  const targetPath = resolveSafeFilePath(request.url || '/');
  if (!targetPath) {
    response.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('403 Forbidden');
    return;
  }

  let filePath = targetPath;
  try {
    const fileStats = await stat(filePath);
    if (fileStats.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }
    const content = await readFile(filePath);
    const extension = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[extension] ?? 'application/octet-stream';
    response.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
    });
    response.end(content);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('404 Not Found');
  }
}

/**
 * 在操作系统默认浏览器中打开试玩地址。
 * @param {string} url - 本地 HTTP 地址。
 * @returns {void}
 */
function openSystemBrowser(url) {
  if (process.platform === 'win32') {
    spawn('cmd.exe', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
  } else if (process.platform === 'darwin') {
    spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
  } else {
    spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
  }
}

/**
 * 按首选端口启动服务器，若端口已被占用则自动递增重试最多 20 次。
 * @param {http.Server} server - HTTP 服务实例。
 * @param {number} startPort - 首选端口。
 * @returns {Promise<number>} 实际监听成功的端口。
 */
function listenWithPortFallback(server, startPort) {
  return new Promise((resolve, reject) => {
    let candidatePort = startPort;
    let attempts = 0;

    const tryListen = () => {
      server.once('error', error => {
        if (error && /** @type {any} */ (error).code === 'EADDRINUSE' && attempts < 20) {
          attempts += 1;
          candidatePort += 1;
          tryListen();
          return;
        }
        reject(error);
      });
      server.listen(candidatePort, '127.0.0.1', () => {
        resolve(candidatePort);
      });
    };

    tryListen();
  });
}

async function main() {
  const { preferredPort, shouldOpenBrowser } = parseCliOptions(process.argv.slice(2));
  const server = http.createServer((request, response) => {
    handleHttpRequest(request, response).catch(error => {
      response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end(`500 Internal Error: ${error.message}`);
    });
  });

  const activePort = await listenWithPortFallback(server, preferredPort);
  const url = `http://127.0.0.1:${activePort}/`;
  process.stdout.write(`========================================\n`);
  process.stdout.write(`《废土要塞》本地试玩服务器已就绪\n`);
  process.stdout.write(`访问地址：${url}\n`);
  process.stdout.write(`关闭方式：关闭本窗口或按 Ctrl+C\n`);
  process.stdout.write(`========================================\n`);

  if (shouldOpenBrowser) {
    openSystemBrowser(url);
  }
}

main().catch(error => {
  process.stderr.write(`本地服务器启动失败：${error.message}\n`);
  process.exitCode = 1;
});
