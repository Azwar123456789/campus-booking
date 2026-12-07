import { Module } from '@nestjs/common';
import { ProgressService } from './progress.service';
import { StudentsController } from './students.controller';

@Module({
  controllers: [StudentsController],
  providers: [ProgressService],
  exports: [ProgressService],
})
export class StudentsModule {}
