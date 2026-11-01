import { getJob } from './jobs';

const TICK_MS = 400;

/**
 * Server-sent progress for a job until it ends. A closed tab must never reach `enqueue`:
 * writing to a closed stream throws outside any request handler and takes the process down.
 */
export function jobEventsResponse(id: string): Response {
	const encoder = new TextEncoder();
	let timer: ReturnType<typeof setInterval> | undefined;
	let closed = false;

	const stop = () => {
		closed = true;
		if (timer) clearInterval(timer);
	};

	const stream = new ReadableStream({
		start(controller) {
			const send = () => {
				if (closed) return;
				const job = getJob(id);
				try {
					if (job) controller.enqueue(encoder.encode(`data: ${JSON.stringify(job)}\n\n`));
					if (!job || job.status === 'done' || job.status === 'error') {
						stop();
						controller.close();
					}
				} catch {
					stop();
				}
			};
			send();
			if (!closed) timer = setInterval(send, TICK_MS);
		},
		cancel: stop
	});

	return new Response(stream, {
		headers: {
			'content-type': 'text/event-stream',
			'cache-control': 'no-cache',
			connection: 'keep-alive'
		}
	});
}
