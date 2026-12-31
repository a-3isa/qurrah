import { BadRequestException, Body, Controller, Get, Injectable, NotFoundException, Param, Patch, Query } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { IsEmail, IsOptional, IsString, Matches, MinLength, ValidateIf } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit';
import { AuthUser, CurrentUser, Roles, SchoolId, SCHOOL_WIDE } from '../auth/auth.decorators';
import { defined, mapPrismaError, MOBILE_MESSAGE, MOBILE_RE } from '../common/validation';
import { studentSearch } from './students';

export class UpdateParentDto {
  @IsOptional() @IsString() @MinLength(1) name?: string;
  @IsOptional() @IsEmail({}, { message: 'Enter a valid email address.' }) email?: string;
  /** null clears it. */
  @ValidateIf((d) => d.phone != null) @Matches(MOBILE_RE, { message: MOBILE_MESSAGE }) phone?: string | null;
}

const parentSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  active: true,
  emailVerifiedAt: true,
  phoneVerifiedAt: true,
  consentAt: true,
  createdAt: true,
  children: {
    select: {
      relation: true,
      restricted: true,
      student: { select: { id: true, code: true, firstName: true, lastName: true, nameAr: true, active: true, class: { select: { id: true, name: true } } } },
    },
    orderBy: { student: { firstName: 'asc' } },
  },
} satisfies Prisma.UserSelect;

/** Parents and guardians of a school, each with their children. */
@Injectable()
export class ParentsService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  list(schoolId: string, q?: string) {
    const term = q?.trim();
    return this.prisma.user.findMany({
      where: {
        schoolId,
        role: Role.PARENT,
        ...(term
          ? {
              OR: [
                { name: { contains: term, mode: 'insensitive' } },
                { email: { contains: term, mode: 'insensitive' } },
                { phone: { contains: term } },
                { children: { some: { student: studentSearch(term) } } },
              ],
            }
          : {}),
      },
      select: parentSelect,
      orderBy: { name: 'asc' },
    });
  }

  async get(schoolId: string, id: string) {
    const parent = await this.prisma.user.findFirst({ where: { id, schoolId, role: Role.PARENT }, select: parentSelect });
    if (!parent) throw new NotFoundException('Parent not found.');
    return parent;
  }

  /**
   * Corrects a slip in what the school wrote, above all a wrong email, with which the parent can't join. Once they
   * have joined, the email and mobile are ones they proved, and only they change them.
   */
  async update(user: AuthUser, schoolId: string, id: string, dto: UpdateParentDto) {
    const before = await this.get(schoolId, id);
    const data = defined({ name: dto.name?.trim(), email: dto.email?.trim().toLowerCase(), phone: dto.phone });
    const { count } = await this.prisma.user
      .updateMany({ where: { id, schoolId, role: Role.PARENT, emailVerifiedAt: null }, data })
      .catch((e) => mapPrismaError(e, 'This email belongs to another account.'));
    if (!count) throw new BadRequestException('This parent has already joined the app, so their details can’t be changed here.');
    await this.audit.log(user, 'parent.update', 'user', id, { ...data, ...(data.email && data.email !== before.email ? { previous: before.email } : {}) });
    return this.get(schoolId, id);
  }
}

@Roles(...SCHOOL_WIDE)
@Controller('parents')
export class ParentsController {
  constructor(private readonly parents: ParentsService) {}

  @Get()
  list(@SchoolId() schoolId: string, @Query('q') q?: string) {
    return this.parents.list(schoolId, q);
  }

  @Get(':id')
  get(@SchoolId() schoolId: string, @Param('id') id: string) {
    return this.parents.get(schoolId, id);
  }

  @Roles(Role.SCHOOL_ADMIN)
  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @SchoolId() schoolId: string, @Param('id') id: string, @Body() dto: UpdateParentDto) {
    return this.parents.update(user, schoolId, id, dto);
  }
}
