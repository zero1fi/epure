import { productsQuerySchema } from '../../../lib/schemas';
import { respond } from '../../../lib/server/respond';

export const POST = (request: Request) =>
  respond(request, productsQuerySchema, ({ ids = [], refs = [] }, { byId, byRef }) => ({
    products: [...ids.flatMap((id) => byId(id) ?? []), ...refs.flatMap((ref) => byRef(ref) ?? [])],
  }));
