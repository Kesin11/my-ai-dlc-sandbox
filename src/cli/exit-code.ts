/**
 * Small, fixed set of exit codes (team.md's error-mapping convention:
 * "usage error, API error, storage error, report-generation error").
 */
export enum ExitCode {
  Success = 0,
  Usage = 1,
  ApiError = 2,
  StorageError = 3,
  ReportError = 4,
}
