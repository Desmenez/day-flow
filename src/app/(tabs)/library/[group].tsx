import { useLocalSearchParams } from 'expo-router';

import { isLibraryGroup } from '@/features/library/library';
import { LibraryGroupPage } from '@/features/library/library-group-page';

export default function LibraryGroupScreen() {
  const { group } = useLocalSearchParams<{ group: string }>();
  return <LibraryGroupPage group={isLibraryGroup(group) ? group : 'all'} />;
}
