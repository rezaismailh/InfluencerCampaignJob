import { handleEditVerify } from '@/app/langganan/actions';
import { formRedirect } from '@/lib/form-redirect';

export async function POST(request: Request) {
  return formRedirect(request, await handleEditVerify(await request.formData()));
}
