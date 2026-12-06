import { handleEditSave } from '@/app/langganan/actions';
import { formRedirect } from '@/lib/form-redirect';

export async function POST(request: Request) {
  return formRedirect(request, await handleEditSave(await request.formData()));
}
