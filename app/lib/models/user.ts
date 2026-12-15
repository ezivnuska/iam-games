if (typeof window !== 'undefined') throw new Error('Server-only module')

import mongoose, { Schema, Model, Document, Types } from 'mongoose'
import { UserRole } from '@iam/shared-types'

export interface UserDocument extends Document {
  _id: Types.ObjectId
  username: string
  email: string
  role: UserRole
  bio: string
  avatar?: Types.ObjectId | null
  password: string
  verified: boolean
  verifyToken?: string
  verifyTokenExpires?: Date
  verifyAttempts?: number
  resetPasswordToken?: string
  resetPasswordExpires?: Date
  autoLoginToken?: string
  autoLoginTokenExpires?: Date
  stripeCustomerId?: string
  stripeDefaultPaymentMethodId?: string
  stripeAccountId?: string
  stripeAccountEnabled?: boolean
  expoPushToken?: string
  createdAt: Date
  updatedAt: Date
  emailVerified?: Date | null
}

const UserSchema = new Schema<UserDocument>(
  {
    username:                       { type: String, required: true, unique: true },
    email:                          { type: String, required: true, unique: true },
    role:                           { type: String, enum: Object.values(UserRole), default: UserRole.User },
    bio:                            { type: String, default: '' },
    avatar:                         { type: Schema.Types.ObjectId, ref: 'Image', default: null },
    password:                       { type: String, required: true },
    verified:                       { type: Boolean, default: false },
    verifyToken:                    String,
    verifyTokenExpires:             Date,
    verifyAttempts:                 { type: Number, default: 0 },
    resetPasswordToken:             String,
    resetPasswordExpires:           Date,
    autoLoginToken:                 String,
    autoLoginTokenExpires:          Date,
    stripeCustomerId:               { type: String },
    stripeDefaultPaymentMethodId:   { type: String },
    stripeAccountId:                { type: String },
    stripeAccountEnabled:           { type: Boolean, default: false },
    expoPushToken:                  { type: String },
  },
  {
    timestamps: true,
    bufferCommands: false,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        ret['id'] = (ret['_id'] as { toString(): string }).toString()
        if (ret['avatar'] && typeof ret['avatar'] === 'object' && '_id' in (ret['avatar'] as object)) {
          const av = ret['avatar'] as { _id: { toString(): string }; variants: unknown }
          ret['avatar'] = { _id: av._id.toString(), variants: av.variants }
        }
        delete ret['_id']
        delete ret['__v']
        delete ret['password']
        delete ret['verifyToken']
        delete ret['verifyTokenExpires']
        delete ret['verifyAttempts']
        delete ret['resetPasswordToken']
        delete ret['resetPasswordExpires']
        delete ret['autoLoginToken']
        delete ret['autoLoginTokenExpires']
        delete ret['stripeCustomerId']
        delete ret['stripeDefaultPaymentMethodId']
        delete ret['stripeAccountId']
        delete ret['expoPushToken']
        return ret
      },
    },
  }
)

const UserModel: Model<UserDocument> =
  mongoose.models.User || mongoose.model<UserDocument>('User', UserSchema)

export default UserModel
