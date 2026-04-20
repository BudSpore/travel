import { Context, Next } from 'koa';
import { v4 as uuidv4 } from 'uuid';

export async function loggerMiddleware(ctx: Context, next: Next) {
  const requestId = ctx.get('X-Request-Id') || uuidv4();
  ctx.set('X-Request-Id', requestId);
  ctx.state.requestId = requestId;

  const start = Date.now();
  
  console.log(`[${requestId}] --> ${ctx.method} ${ctx.url}`);
  
  await next();
  
  const duration = Date.now() - start;
  console.log(`[${requestId}] <-- ${ctx.method} ${ctx.url} ${ctx.status} ${duration}ms`);
}
