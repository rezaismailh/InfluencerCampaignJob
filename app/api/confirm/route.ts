import { handleConfirm } from '@/app/langganan/actions';
import { formRedirect } from '@/lib/form-redirect';

export async function POST(request: Request) {
  return formRedirect(request, await handleConfirm(await request.formData()));
}
