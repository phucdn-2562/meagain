import { AuthProviderType } from '@/modules/users/constant/user.constant';
import { User, UserDocument } from '@/modules/users/schemas/user.schema';
import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';

type ResolveProviderAccountParams = {
  anonymousUserId: Types.ObjectId;
  provider: AuthProviderType;
  subject: string;
  email?: string | null;
  displayName?: string;
  avatarUrl?: string;
  now: Date;
  session: ClientSession;
  invalidIdentityErrorCode: string;
  invalidIdentityMessage: string;
  missingEmailErrorCode: string;
  missingEmailMessage: string;
};

@Injectable()
export class ProviderAccountLinkerService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {}

  async resolveOrCreateRegisteredUser(params: ResolveProviderAccountParams) {
    const {
      anonymousUserId,
      provider,
      subject,
      email,
      displayName,
      avatarUrl,
      now,
      session,
      invalidIdentityErrorCode,
      invalidIdentityMessage,
      missingEmailErrorCode,
      missingEmailMessage,
    } = params;
    const normalizedEmail = email?.trim().toLowerCase() || undefined;
    const linkableEmail =
      normalizedEmail && this.isLinkableEmail(provider, normalizedEmail) ? normalizedEmail : undefined;
    const providerAccount = {
      providerName: provider,
      providerId: subject,
      email: normalizedEmail,
      linkedAt: now,
    };

    // Existing provider always wins. The current device simply signs in to
    // the account that already owns this provider identity.
    const userByProvider = await this.userModel
      .findOne({
        authProviders: {
          $elemMatch: {
            providerName: provider,
            providerId: subject,
          },
        },
        deletedAt: null,
      })
      .session(session)
      .exec();

    if (userByProvider) {
      if (!userByProvider.authProviders?.length) {
        throw new ConflictException({
          errorCode: invalidIdentityErrorCode,
          message: invalidIdentityMessage,
        });
      }

      return {
        user: userByProvider,
        linkedByEmail: false,
        canSync: false,
      };
    }

    // A new provider cannot create/promote an account without a verified email.
    if (!normalizedEmail) {
      throw new ConflictException({
        errorCode: missingEmailErrorCode,
        message: missingEmailMessage,
      });
    }

    // Providers with the same non-private email are merged into the existing
    // registered account. Guest data/subscription from the current device is
    // not moved into that existing account.
    const userByEmail = linkableEmail
      ? await this.userModel
          .findOneAndUpdate(
            {
              primaryEmail: linkableEmail,
              deletedAt: null,
              'authProviders.0': { $exists: true },
            },
            {
              $addToSet: {
                authProviders: providerAccount,
              },
            },
            { returnDocument: 'after', session },
          )
          .exec()
      : null;

    if (userByEmail) {
      return {
        user: userByEmail,
        linkedByEmail: true,
        canSync: false,
      };
    }

    // First account sync: promote the current anonymous user in place.
    // Keeping the same _id preserves all guest-owned data and subscriptions.
    const userSet: Record<string, unknown> = {
      firstAccountSyncedAt: now,
      primaryEmail: normalizedEmail,
    };
    if (displayName) userSet.displayName = displayName;
    if (avatarUrl) userSet.avatarUrl = avatarUrl;

    const promotedUser = await this.userModel
      .findOneAndUpdate(
        {
          _id: anonymousUserId,
          deletedAt: null,
          'authProviders.0': { $exists: false },
        },
        {
          $set: userSet,
          $addToSet: {
            authProviders: providerAccount,
          },
        },
        { returnDocument: 'after', session },
      )
      .exec();

    if (!promotedUser) {
      throw new ConflictException({
        errorCode: invalidIdentityErrorCode,
        message: invalidIdentityMessage,
      });
    }

    return {
      user: promotedUser,
      linkedByEmail: false,
      canSync: true,
    };
  }

  private isLinkableEmail(provider: AuthProviderType, email: string): boolean {
    if (provider !== AuthProviderType.APPLE) return true;

    return !email.endsWith('@privaterelay.appleid.com');
  }
}
