// adapter-node asume `https` cuando no hay PROTOCOL_HEADER: sin ORIGIN el chequeo
// CSRF compara el Origin http:// del browser contra https:// y rechaza todo POST.
process.env.ORIGIN ??= 'http://toolbox.localhost:3460';
// El default de adapter-node es 512K: cualquier video o audio real da 413.
process.env.BODY_SIZE_LIMIT ??= '2G';
process.env.HOST = '127.0.0.1';
process.env.PORT ??= '3460';
await import('./build/index.js');
