export function isProjectDataReadyForIdentity(
  userId: string | null,
  loadedAccountUid: string | null
): boolean {
  return loadedAccountUid === userId;
}

export function shouldPersistProjectsLocally(
  userId: string | null,
  loadedAccountUid: string | null
): boolean {
  return userId === null && isProjectDataReadyForIdentity(userId, loadedAccountUid);
}

export function shouldShowProjectsLoading(input: {
  authLoading: boolean;
  accountProjectsLoading: boolean;
  isReadyForIdentity: boolean;
  syncError: string;
}): boolean {
  return (
    input.authLoading ||
    input.accountProjectsLoading ||
    (!input.isReadyForIdentity && !input.syncError)
  );
}
