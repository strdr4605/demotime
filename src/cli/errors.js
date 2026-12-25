/** The exit codes of all commands. */
export const EXIT = { OK: 0, FOUND_ERRORS: 1, WRONG_USE: 2, CANNOT_RUN: 3 };

/** An error that the person can correct. The router prints its message and gives back its exit code. */
export class CliError extends Error {
  /**
   * @param {string} message
   * @param {number} exitCode
   */
  constructor(message, exitCode) {
    super(message);
    this.exitCode = exitCode;
  }
}
