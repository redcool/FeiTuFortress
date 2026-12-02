/**
 * 《废土要塞》结构化日志适配入口。
 * 原因：直接复用跨项目通用库 vendor/FTCommonTools/structured-logger，保持唯一实现来源。
 */
export {
  LOG_LEVEL,
  StructuredLogger,
  formatLogRecord,
} from '../../vendor/FTCommonTools/structured-logger/StructuredLogger.js';
