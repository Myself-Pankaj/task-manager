import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

export type TaskDocument = Task & Document;

export enum TaskStatus {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  DONE = 'DONE',
}

@Schema({ timestamps: true })
export class Task {
  @Prop({ type: String, required: true })
  title?: string;

  @Prop({ type: String })
  description?: string;

  @Prop({ type: String, enum: TaskStatus, default: TaskStatus.TODO })
  status?: TaskStatus;

  @Prop({ type: Date })
  dueDate?: Date;

  @Prop({ type: Date, default: null })
  completedAt?: Date;
  @Prop({
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium',
  })
  priority?: 'low' | 'medium' | 'high';

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  userId!: MongooseSchema.Types.ObjectId;
}

export const TaskSchema = SchemaFactory.createForClass(Task);

TaskSchema.pre('save', function (next) {
  if (this.isModified('status')) {
    if (this.status === TaskStatus.DONE) {
      if (!this.completedAt) {
        this.completedAt = new Date();
      }
    } else {
      this.completedAt = undefined;
    }
  }
  next();
});
