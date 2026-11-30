import { NextResponse, type NextRequest } from 'next/server';
import { demoModeEnabled } from '@/lib/firebase/config';

export function proxy(request: NextRequest) {
  if (!demoModeEnabled && request.nextUrl.pathname !== '/api/status') {
    return NextResponse.json({message:'Los registros requieren el cliente autenticado de Firestore.'}, {status:410});
  }
  return NextResponse.next();
}
export const config = { matcher: ['/api/:path*'] };
