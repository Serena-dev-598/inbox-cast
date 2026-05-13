import { Provider } from "@prisma/client";

import { prisma } from "@/server/db/prisma";
import { decryptSecret, encryptSecret } from "@/server/security/crypto";

export type ConnectedAccountSummary = {
  id: string;
  provider: Provider;
  emailAddress: string;
  updatedAt: Date;
};

export async function listConnectedAccounts(userId: string): Promise<ConnectedAccountSummary[]> {
  const accounts = await prisma.connectedAccount.findMany({
    where: { userId, isActive: true },
    orderBy: { updatedAt: "desc" },
    select: { id: true, provider: true, emailAddress: true, updatedAt: true },
  });
  return accounts;
}

export async function getConnectedAccount(userId: string, provider: Provider) {
  return prisma.connectedAccount.findFirst({
    where: { userId, provider, isActive: true },
  });
}

export async function upsertConnectedAccount(input: {
  userId: string;
  provider: Provider;
  emailAddress: string;
  externalAccountId: string;
  accessToken: string;
  refreshToken?: string | null;
  scope: string;
  tokenExpiresAt?: Date | null;
}) {
  const encryptedAccessToken = encryptSecret(input.accessToken);
  const encryptedRefreshToken = input.refreshToken ? encryptSecret(input.refreshToken) : null;

  return prisma.connectedAccount.upsert({
    where: {
      userId_provider: {
        userId: input.userId,
        provider: input.provider,
      },
    },
    create: {
      userId: input.userId,
      provider: input.provider,
      emailAddress: input.emailAddress,
      externalAccountId: input.externalAccountId,
      encryptedAccessToken,
      encryptedRefreshToken,
      scope: input.scope,
      tokenExpiresAt: input.tokenExpiresAt,
      isActive: true,
    },
    update: {
      emailAddress: input.emailAddress,
      externalAccountId: input.externalAccountId,
      encryptedAccessToken,
      encryptedRefreshToken: encryptedRefreshToken ?? undefined,
      scope: input.scope,
      tokenExpiresAt: input.tokenExpiresAt,
      isActive: true,
    },
  });
}

export async function disconnectAccount(userId: string, provider: Provider) {
  await prisma.connectedAccount.updateMany({
    where: { userId, provider },
    data: { isActive: false },
  });
}

export function decryptTokens(account: {
  encryptedAccessToken: string;
  encryptedRefreshToken: string | null;
}) {
  return {
    accessToken: decryptSecret(account.encryptedAccessToken),
    refreshToken: account.encryptedRefreshToken ? decryptSecret(account.encryptedRefreshToken) : undefined,
  };
}
