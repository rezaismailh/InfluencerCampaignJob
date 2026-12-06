import { handleApply } from '@/app/job/[slug]/actions';
import { formRedirect } from '@/lib/form-redirect';

export async function POST(request: Request) {
  return formRedirect(request, await handleApply(await request.formData()));
}
