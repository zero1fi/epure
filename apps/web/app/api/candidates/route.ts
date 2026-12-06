import { findCandidates, type CandidateQuery } from '../../../lib/candidates';
import { candidateQuerySchema } from '../../../lib/schemas';
import { respond } from '../../../lib/server/respond';

export const POST = (request: Request) =>
  respond(request, candidateQuerySchema, (query, { products, byId }) =>
    findCandidates(products, byId, query as CandidateQuery));
