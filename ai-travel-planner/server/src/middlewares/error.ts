import { Context, Next } from 'koa';

export async function errorMiddleware(ctx: Context, next: Next) {
  try {
    await next();
  } catch (err: any) {
    const requestId = ctx.state.requestId || 'unknown';
    
    console.error(`[${requestId}] Error:`, err.message);
    
    ctx.status = err.status || 500;
    ctx.body = {
      success: false,
      error: {
        code: err.code || 'INTERNAL_ERROR',
        message: err.message || 'Internal Server Error',
        requestId,
      },
    };
  }
}
