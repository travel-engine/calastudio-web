import { STUDIO_DOMAIN } from '@/lib/seo'

// Tells Android which apps may open this site full screen and handle its links (Digital Asset
// Links). Dev only for now: the test app (travel-engine/calastudio-android), by its test key's
// fingerprint. Production lists nothing until there's a Play Store app and key.
const TEST_APP = {
  relation: ['delegate_permission/common.handle_all_urls'],
  target: {
    namespace: 'android_app',
    package_name: 'app.calastudio.member.test',
    sha256_cert_fingerprints: ['2B:9B:9F:0C:5F:CB:BC:9C:46:32:7A:AC:1C:46:C4:79:BB:B9:FA:58:91:3D:DF:91:F2:A5:0F:99:90:C8:D0:3A'],
  },
}

export const dynamic = 'force-static'

export function GET() {
  return Response.json(STUDIO_DOMAIN === 'dev.calastudio.app' ? [TEST_APP] : [])
}
