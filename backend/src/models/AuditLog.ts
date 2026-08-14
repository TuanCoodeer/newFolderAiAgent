import { DataTypes, Model, ForeignKey } from 'sequelize';
import { sequelize } from '../config/database';
import { User } from './User';

export class AuditLog extends Model {
  declare id: string;
  declare actorId: ForeignKey<User['id']>;
  declare action: string;
  declare resourceType: string;
  declare resourceId: string;
  declare changes: Record<string, any>;
  declare reason: string;
  declare timestamp: Date;
}

AuditLog.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    actorId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onDelete: 'SET NULL',
    },
    action: {
      type: DataTypes.STRING(100),
      allowNull: false,
      comment:
        'Admin action (e.g., DELETE_ACCOUNT, MODIFY_SCORE, CREATE_QUIZ)',
    },
    resourceType: {
      type: DataTypes.STRING(50),
      allowNull: false,
      comment: 'Type of resource affected (e.g., user, quiz, submission)',
    },
    resourceId: {
      type: DataTypes.UUID,
      allowNull: false,
      comment: 'ID of the affected resource',
    },
    changes: {
      type: DataTypes.JSONB,
      allowNull: false,
      comment: 'JSON object recording what changed',
    },
    reason: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Reason for the change',
    },
    timestamp: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: 'AuditLog',
    tableName: 'audit_logs',
    timestamps: false,
    underscored: true,
    indexes: [
      {
        fields: ['actor_id', 'timestamp'],
        name: 'idx_audit_logs_actor_id',
      },
    ],
  }
);
