import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { fromDocumentParams } from '@/core/document';
import { DocumentScreen } from '@/screens/document';

export default function DocumentRoute() {
  const { document } = useLocalSearchParams<{ document?: string }>();
  const [doc] = useState(() => fromDocumentParams({ document }));
  return <DocumentScreen doc={doc} />;
}
