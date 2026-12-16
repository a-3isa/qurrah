-- CreateTable
CREATE TABLE "GatewaySilence" (
    "id" TEXT NOT NULL,
    "gatewayId" TEXT NOT NULL,
    "from" TIMESTAMP(3) NOT NULL,
    "to" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GatewaySilence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GatewaySilence_gatewayId_to_idx" ON "GatewaySilence"("gatewayId", "to");

-- AddForeignKey
ALTER TABLE "GatewaySilence" ADD CONSTRAINT "GatewaySilence_gatewayId_fkey" FOREIGN KEY ("gatewayId") REFERENCES "Gateway"("id") ON DELETE CASCADE ON UPDATE CASCADE;
