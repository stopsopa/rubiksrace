const log = (function () {
  try {
    return (...args: unknown[]) => console.log(`rubiks.js log`, ...args);
  } catch (e) {
    return () => {};
  }
})();

export default log;
