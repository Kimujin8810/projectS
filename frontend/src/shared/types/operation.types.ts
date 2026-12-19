// 画像処理定義とパラメータの型定義
// 入出力データの種類
export type PortDataType =
  | 'image'

// 入力端子の定義
export type InputDefinition = {
  id: string
  label: string
  dataType: PortDataType
  required: boolean
}

// 出力端子の定義
export type OutputDefinition = {
  id: string
  label: string
  dataType: PortDataType
}

// 整数パラメータの定義
export type IntegerParameterDefinition = {
  type: 'integer'
  label: string
  min: number
  max: number
  default: number
}

// パラメータの定義
export type ParameterDefinition =
  IntegerParameterDefinition

// 画像処理機能の定義
export type OperationDefinition = {
  type: string
  label: string
  inputs: InputDefinition[]
  outputs: OutputDefinition[]
  params: Record<string, ParameterDefinition>
}

// JSONファイル全体の定義
export type OperationCatalog = {
  operations: OperationDefinition[]
}
