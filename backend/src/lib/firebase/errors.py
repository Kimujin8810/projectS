class DocumentNotFoundError(LookupError):
    # 対象が存在しない場合と、操作に必要な所有権がない場合の共通エラー。
    # FastAPI ではこのエラーを 404 に変換できる。
    pass


class RevisionConflictError(RuntimeError):
    # 編集開始時の revision と、更新直前の revision が異なる場合のエラー。
    # FastAPI は 409 を返し、必要に応じて現在の revision を案内できる。
    def __init__(self, current_revision: int):
        super().__init__(f"Document is already at revision {current_revision}.")
        self.current_revision = current_revision
