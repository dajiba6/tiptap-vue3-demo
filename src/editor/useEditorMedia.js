import {
  normalizeMediaResolverResult,
  normalizeMediaUploadResult
} from '../components/editor/mediaDocumentUtils'

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('read-failed'))
    reader.readAsDataURL(file)
  })

export const useEditorMedia = ({
  getEditor,
  isReadonly,
  imageInputRef,
  videoInputRef,
  imageMaxBytes,
  videoMaxBytes,
  imageMaxMb,
  videoMaxMb,
  mediaUploader,
  mediaResolver,
  notifyMediaUpload,
  persistContent
}) => {
  const getEditorInstance = () => (typeof getEditor === 'function' ? getEditor() : null)

  const triggerImageUpload = () => {
    if (isReadonly()) {
      return
    }
    imageInputRef.value?.click()
  }

  const triggerVideoUpload = () => {
    if (isReadonly()) {
      return
    }
    videoInputRef.value?.click()
  }

  const uploadMedia = async (file, mediaType) => {
    if (typeof mediaUploader === 'function') {
      const rawUploadResult = await mediaUploader(file, { type: mediaType })
      const uploadResult = normalizeMediaUploadResult(rawUploadResult)

      if (!uploadResult.sourceRef && !uploadResult.displayUrl) {
        throw new Error('upload-missing-reference')
      }

      let displayUrl = uploadResult.displayUrl || uploadResult.sourceRef
      const sourceRef = uploadResult.sourceRef || displayUrl

      if (
        typeof mediaResolver === 'function' &&
        sourceRef &&
        (!displayUrl || displayUrl === sourceRef)
      ) {
        const resolved = await mediaResolver(sourceRef, { type: mediaType })
        const resolvedUrl = normalizeMediaResolverResult(resolved)
        if (resolvedUrl) {
          displayUrl = resolvedUrl
        }
      }

      return {
        sourceRef,
        displayUrl: displayUrl || sourceRef
      }
    }

    const dataUrl = await readFileAsDataUrl(file)
    return {
      sourceRef: dataUrl,
      displayUrl: dataUrl
    }
  }

  const onImagePicked = async (event) => {
    const instance = getEditorInstance()
    if (!instance || isReadonly()) {
      return
    }

    const file = event.target?.files?.[0]
    if (!file) {
      return
    }

    notifyMediaUpload({ type: 'image', status: 'uploading', name: file.name })
    try {
      if (file.size > imageMaxBytes.value) {
        throw new Error('image-too-large')
      }

      const uploadResult = await uploadMedia(file, 'image')
      instance
        .chain()
        .focus()
        .setImage({
          src: uploadResult.displayUrl,
          sourceRef: uploadResult.sourceRef,
          alt: file.name,
          title: file.name
        })
        .run()
      persistContent(instance)
      notifyMediaUpload({ type: 'image', status: 'success', name: file.name })
    } catch (error) {
      notifyMediaUpload({
        type: 'image',
        status: 'error',
        name: file.name,
        message:
          error?.message === 'image-too-large'
            ? `Image exceeds ${imageMaxMb.value}MB limit`
            : error?.message === 'upload-missing-reference'
              ? 'Image upload response has no usable URL/reference'
              : 'Image upload failed'
      })
    } finally {
      event.target.value = ''
    }
  }

  const onVideoPicked = async (event) => {
    const instance = getEditorInstance()
    if (!instance || isReadonly()) {
      return
    }

    const file = event.target?.files?.[0]
    if (!file) {
      return
    }

    notifyMediaUpload({ type: 'video', status: 'uploading', name: file.name })
    try {
      if (file.size > videoMaxBytes.value) {
        throw new Error('video-too-large')
      }

      const uploadResult = await uploadMedia(file, 'video')
      instance
        .chain()
        .focus()
        .setLocalVideo({
          src: uploadResult.displayUrl,
          sourceRef: uploadResult.sourceRef,
          title: file.name,
          mime: file.type || ''
        })
        .run()
      persistContent(instance)
      notifyMediaUpload({ type: 'video', status: 'success', name: file.name })
    } catch (error) {
      notifyMediaUpload({
        type: 'video',
        status: 'error',
        name: file.name,
        message:
          error?.message === 'video-too-large'
            ? `Video exceeds ${videoMaxMb.value}MB limit`
            : error?.message === 'upload-missing-reference'
              ? 'Video upload response has no usable URL/reference'
              : 'Video upload failed'
      })
    } finally {
      event.target.value = ''
    }
  }

  return {
    triggerImageUpload,
    triggerVideoUpload,
    onImagePicked,
    onVideoPicked
  }
}
