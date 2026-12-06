import type { z } from 'zod';
import { CatalogueMissing, getCatalogue, type Catalogue } from './catalogue';

/** Validates the JSON body, then answers with the handler's result. Internal errors stay in the logs. */
export async function respond<S extends z.ZodType>(
  request: Request,
  schema: S,
  handler: (body: z.infer<S>, catalogue: Catalogue) => unknown,
): Promise<Response> {
  const parsed = schema.safeParse(await request.json().catch(() => undefined));
  if (!parsed.success) return Response.json({ error: 'Requête invalide.' }, { status: 400 });
  try {
    return Response.json(handler(parsed.data, await getCatalogue()));
  } catch (error) {
    if (error instanceof CatalogueMissing) return Response.json({ error: error.message }, { status: 503 });
    console.error(error);
    return Response.json({ error: 'Erreur du serveur.' }, { status: 500 });
  }
}
