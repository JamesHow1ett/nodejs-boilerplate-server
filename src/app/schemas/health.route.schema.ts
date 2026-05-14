import { z as zod } from 'zod';
import { HTTP_CODES } from '../constants/http-codes';

export const healthResponseSchema = {
  schema: {
    response: {
      [HTTP_CODES.OK]: zod.object({
        message: zod.string(),
      }),
    },
  },
};
