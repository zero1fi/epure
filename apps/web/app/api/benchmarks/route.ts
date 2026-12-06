import { z } from 'zod';
import { gpuResults } from '../../../lib/server/benchmarks';
import { respond } from '../../../lib/server/respond';

const query = z.strictObject({ gpu: z.string().max(64) });

export const POST = (request: Request) => respond(request, query, ({ gpu }, { byId }) => gpuResults(byId(gpu)));
