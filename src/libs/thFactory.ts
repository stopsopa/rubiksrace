const th = (module: string) => (msg: string) => new Error(`rubiks ${module} error: ${msg}`);

export default th;
