import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

/**
 * What an instructor assesses after a driving lesson (ADR-035). Rows are reference data: the
 * wording of an area that is in use never changes, so old evaluations keep their meaning. A new
 * wording is a new area; the old one is deactivated.
 */
@Entity({ name: 'evaluation_areas' })
@Unique('UQ_evaluation_areas_code', ['code'])
@Check('CHK_evaluation_areas_code_format', `"code" ~ '^[a-z][a-z0-9_]*$'`)
export class EvaluationArea {
  @PrimaryGeneratedColumn('uuid', {
    primaryKeyConstraintName: 'PK_evaluation_areas',
  })
  id!: string;

  @Column({ type: 'varchar', length: 40 })
  code!: string;

  @Column({ type: 'varchar', length: 100 })
  name!: string;

  @Column({ name: 'sort_order', type: 'int' })
  sortOrder!: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
